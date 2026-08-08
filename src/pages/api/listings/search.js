import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';
import User from '@/models/User';
import { escapeRegex } from '@/lib/regex';
import { rankVehicles, MAX_RANKING_CANDIDATES } from '@/lib/ranking';
import { sendApiError } from '@/lib/apiError';
import { logEvent } from '@/lib/eventLog';

export default async function handler(req, res) {
  try {
    const { lng, lat, radius = 15, type, brand, minPrice, maxPrice, year, page = 1, userId, district } = req.query;

    await dbConnect();

    const query = { status: 'active' };
    if (type) query.vehicleType = type;
    if (brand) query.brand = new RegExp(escapeRegex(brand), 'i');
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }
    if (year) query.year = Number(year);

    // Who's asking? Used to bias ranking toward their own district even when
    // they didn't pass one explicitly (e.g. the home feed). Doesn't affect
    // *what* is returned (still public/active-only unless it's the userId
    // owner-view case below), only the order.
    let buyerDistrict = district || null;
    const authHeader = req.headers.authorization;
    let decodedAuth = null;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        decodedAuth = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
      } catch {
        /* treat as anonymous */
      }
    }

    // Tracks whether this request is the seller viewing their own listings
    // (dashboard "My Listings"), as opposed to a buyer browsing them —
    // used below to skip the visibility filter for owner-views, same
    // reasoning as the status-filter relaxation right below.
    let isOwnerView = false;

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ error: 'Invalid userId' });
      }
      query.seller = userId; // for dealer profile / "my listings"

      // "My Listings" needs to show sold/inactive listings too, not just
      // active ones — otherwise a seller's own sold ad disappears from their
      // dashboard and they can never reach it to delete it. Only relax the
      // status filter when the caller is authenticated as that same seller;
      // public callers (e.g. a buyer browsing a dealer's profile) still only
      // ever see 'active' listings. (Admins have their own, fuller endpoint
      // — /api/admin/listings — for cross-user listing management.)
      if (decodedAuth?.id === userId) {
        delete query.status;
        isOwnerView = true;
      }
    }

    // parseFloat on an empty/missing query param yields NaN — guard so an
    // absent lng/lat never gets fed to the geo filter as literal NaN.
    //
    // Deliberately $geoWithin/$centerSphere here, NOT $near/$nearSphere.
    // $near and $nearSphere force MongoDB to own the sort order itself,
    // which conflicts with the explicit .sort({ createdAt: -1 }) below
    // and throws "$geoNear, $near, and $nearSphere are not allowed in
    // this context" (code 5626500). $geoWithin is a pure filter — no
    // implicit sort — and rankVehicles() below already re-sorts the
    // candidates by actual distance using buyerCoords, so nothing is
    // lost by not having Mongo sort by distance itself.
    const parsedLng = parseFloat(lng);
    const parsedLat = parseFloat(lat);
    if (!isNaN(parsedLng) && !isNaN(parsedLat)) {
      const radiusInRadians = (parseInt(radius) || 15) / 6378.1; // km -> radians (Earth radius)
      query.location = {
        $geoWithin: {
          $centerSphere: [[parsedLng, parsedLat], radiusInRadians],
        },
      };
    }

    let buyerPreferences = null;
    let viewerRole = null;
    if (!buyerDistrict && decodedAuth?.id) {
      // Best-effort: fall back to the logged-in buyer's home district if they
      // didn't pass one explicitly. Cheap single lookup, only when needed.
      // Also grabs `role`, needed for the visibility filter below.
      const requester = await User.findById(decodedAuth.id).select('district preferences role');
      buyerDistrict = requester?.district || null;
      buyerPreferences = requester?.preferences || null;
      viewerRole = requester?.role || null;
    } else if (decodedAuth?.id) {
      // District was already known (query param) but we still want
      // preferences for the interest-match ranking bias, and role for the
      // visibility filter — same lookup, just selecting different fields.
      const requester = await User.findById(decodedAuth.id).select('preferences role');
      buyerPreferences = requester?.preferences || null;
      viewerRole = requester?.role || null;
    }

    // Visibility targeting (Phase D.2): a seller can restrict a listing to
    // "individuals only" or "dealers only" at posting time (see Vehicle.
    // visibility). Enforce it on every read path here — skip only for the
    // seller's own "My Listings" view, which should always show everything
    // they posted regardless of who it's targeted at. Anonymous visitors
    // and accounts that haven't picked individual/dealer yet (role
    // 'pending') only see listings targeted at 'both', since we don't know
    // which audience they belong to. `null` is included in every $in below
    // because Mongo's $in-with-null also matches documents where the field
    // is simply absent — needed for any listing created before this field
    // existed, which won't have `visibility` set at all in the database
    // even though the schema default is 'both' for new documents.
    if (!isOwnerView) {
      if (viewerRole === 'individual') {
        query.visibility = { $in: ['individual', 'both', null] };
      } else if (viewerRole === 'dealer') {
        query.visibility = { $in: ['dealer', 'both', null] };
      } else {
        query.visibility = { $in: ['both', null] };
      }
    }

    // Lazy expiry: clear any "featured"/priority-boost flags that ran out
    // since the last read, instead of relying on a cron job to sweep them.
    // (rankVehicles also independently re-checks expiresAt, so a missed sweep
    // never lets an expired boost outrank things — this just keeps the flags
    // themselves tidy for anything that reads them directly, e.g. admin views.)
    await Vehicle.updateMany(
      { isFeatured: true, featuredUntil: { $ne: null, $lt: new Date() } },
      { isFeatured: false }
    );
    await Vehicle.updateMany(
      { 'priorityBoost.active': true, 'priorityBoost.expiresAt': { $ne: null, $lt: new Date() } },
      { 'priorityBoost.active': false }
    );

    const limit = 12;
    const pageNum = parseInt(page);
    const skip = (pageNum - 1) * limit;

    const total = await Vehicle.countDocuments(query);
    const candidates = await Vehicle.find(query)
      .populate('seller', 'phoneNumber role subscription.status name ratingSummary isIdentityVerified profilePicture')
      .sort({ createdAt: -1 })
      .limit(MAX_RANKING_CANDIDATES);

    const ranked = rankVehicles(candidates, {
      buyerDistrict,
      buyerCoords: !isNaN(parsedLng) && !isNaN(parsedLat) ? [parsedLng, parsedLat] : null,
      buyerPreferences,
    });
    const vehicles = ranked.slice(skip, skip + limit);

    // Only log when there's genuine search INTENT — at least one real
    // filter — and this isn't a userId-scoped "my listings"/dealer-
    // profile fetch (that's browsing a specific seller, not expressing
    // demand for a brand/type/budget). Without this guard, every plain
    // home-feed load would get logged as a "search" and drown out the
    // actual signal Phase 3's demand/matching work needs — the whole
    // point of this event type (see models/Event.js) is closing the gap
    // where manual filter searches, unlike AI-chat searches (ChatLog),
    // had no record anywhere at all.
    const hasRealFilter = !!(type || brand || minPrice || maxPrice || year);
    if (hasRealFilter && !userId && pageNum === 1) {
      logEvent({
        type: 'search',
        userId: decodedAuth?.id || null,
        metadata: {
          vehicleType: type || null,
          brand: brand || null,
          minPrice: minPrice ? Number(minPrice) : null,
          maxPrice: maxPrice ? Number(maxPrice) : null,
          year: year ? Number(year) : null,
          district: buyerDistrict || null,
          radius: Number(radius) || 15,
          resultCount: total,
        },
      });
    }

    res.status(200).json({ vehicles, page: pageNum, pages: Math.ceil(total / limit), total });
  } catch (error) {
    return sendApiError(res, error, 'listings/search');
  }
}