import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import ChatLog from '@/models/ChatLog';
import SavedSearch from '@/models/SavedSearch';
import { haversineKm } from '@/lib/geo';
import { sendApiError } from '@/lib/apiError';
import { canAccessFeature } from '@/lib/subscriptionTiers';

// GET /api/dealer/demand — "what should I stock" per your own product
// brief (Dealer Dashboard doc, section 7 "Demand Analytics"). Gated as a
// Pro Max EXCLUSIVE per the Phase 2.5 subscription model — neither the
// Free Trial nor plain Pro tier gets this (see
// lib/subscriptionTiers.js TIERS.pro.features.demandInsights: false).
// This is deliberately the flagship Pro Max differentiator, matching the
// product brief's framing that demand/market intelligence — not just
// higher quotas — is what should make Pro Max worth paying more for.
//
// Two real signals, both scoped to near the dealer's own shop (via
// User.getEffectiveLocation(), which already exists but was unused
// before this route — falls back to the dealer's personal location if
// they haven't set a shop location yet):
//
//   1. Saved searches near them (see SavedSearch model, built in Phase
//      1.2) — the strongest possible signal, since it's a specific buyer
//      with money who searched for something and either found nothing or
//      opted in explicitly. "Still unmatched" searches are the clearest
//      "if you stocked this, someone specific is waiting" signal this
//      app can produce today.
//   2. AI chat search intent (ChatLog.extractedIntent — brand/type/
//      district/budget the assistant extracted from natural-language
//      buyer questions, see lib/ai.js and api/ai/chat.js) — broader but
//      less certain than #1, since asking the AI assistant doesn't mean
//      the buyer will wait around for a matching listing to notify them.
//
// Deliberately NOT platform-wide the way /api/admin/chat-insights.js is
// — a dealer in Kalna doesn't care that Kolkata is searching for
// Royal Enfields. Distance-scoped using the same haversine calculation
// ranking.js and saved-search matching already use.
const DEMAND_RADIUS_KM = 30; // wider than the buyer-facing default search radius (see DEFAULT_RADIUS) since this is "what's the local market want", not "show me nearby listings"
const WINDOW_DAYS = 30;

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  if (!canAccessFeature(req.user, 'demandInsights')) {
    return res.status(403).json({ error: 'Demand Insights is a Pro Max feature.', requiresUpgrade: true });
  }

  try {
    const { coordinates, district: dealerDistrict } = req.user.getEffectiveLocation();
    const hasLocation = Array.isArray(coordinates) && coordinates.some((c) => c !== 0);

    if (!hasLocation) {
      // A brand-new dealer who hasn't set a shop or personal location yet
      // has nothing to scope "nearby demand" against — rather than
      // silently falling back to platform-wide data (which would be
      // misleading — "most wanted" implies "wanted near you"), say so
      // plainly and let the dashboard prompt them to set a location.
      return res.json({ hasLocation: false, radiusKm: DEMAND_RADIUS_KM, windowDays: WINDOW_DAYS });
    }

    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);

    // Saved searches don't store a plain lat/lng the way a $geoNear-able
    // query would want directly — matching a small, bounded set of
    // "recently active, has coordinates" docs in JS (same approach
    // lib/savedSearchMatch.js already takes, for the same reason: this
    // app's scale doesn't need a geo aggregation pipeline for this) is
    // simpler to verify correct than a $geoWithin stage here.
    //
    // .limit() added during a full codebase re-audit: this query is
    // PLATFORM-WIDE (every active saved search in the last 30 days,
    // not scoped to one dealer), unlike almost every other query in
    // this codebase which is naturally bounded by being scoped to one
    // user/dealer. At today's scale this never gets close to the cap,
    // but without one, this would become an increasingly expensive
    // near-full-collection scan as the platform grows — exactly the
    // kind of thing worth fixing before it's a real problem rather than
    // after. If this cap is ever actually reached in practice, the
    // right fix is a real $geoWithin/2dsphere query here instead of
    // raising the number further.
    const candidateSearches = await SavedSearch.find({
      active: true,
      createdAt: { $gte: since },
      'location.coordinates': { $exists: true },
    }).select('vehicleType brand minPrice maxPrice location lastMatchedAt').limit(5000);

    const nearbySearches = candidateSearches.filter((s) => {
      const dist = haversineKm(coordinates, s.location.coordinates);
      return dist <= DEMAND_RADIUS_KM;
    });

    const unmatchedNearby = nearbySearches.filter((s) => !s.lastMatchedAt);

    const tally = (list, field) => {
      const counts = {};
      for (const s of list) {
        const key = s[field];
        if (!key) continue;
        counts[key] = (counts[key] || 0) + 1;
      }
      return Object.entries(counts)
        .map(([key, count]) => ({ key, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    };

    // Budget bands from unmatched nearby searches — a coarse histogram
    // rather than exact min/max pairs, since "₹50k–70k" is a far more
    // actionable stocking signal than a list of 15 slightly different
    // price ranges nobody can eyeball.
    const BUDGET_BANDS = [
      { label: 'Under ₹50,000', max: 50000 },
      { label: '₹50,000–₹90,000', max: 90000 },
      { label: '₹90,000–₹1,50,000', max: 150000 },
      { label: 'Above ₹1,50,000', max: Infinity },
    ];
    const budgetTally = BUDGET_BANDS.map((band) => ({ label: band.label, count: 0 }));
    for (const s of unmatchedNearby) {
      const budget = s.maxPrice ?? s.minPrice;
      if (budget == null) continue;
      const bandIdx = BUDGET_BANDS.findIndex((b) => budget <= b.max);
      if (bandIdx >= 0) budgetTally[bandIdx].count += 1;
    }

    // AI chat demand, scoped by the district string the assistant
    // extracted (see ChatLog model comment) — matched against the
    // dealer's own effective district (from getEffectiveLocation() above,
    // which already handles the shop-vs-personal-location fallback).
    // Simple string match rather than distance-based, since ChatLog
    // doesn't store coordinates.
    const chatMatch = { createdAt: { $gte: since } };
    if (dealerDistrict) chatMatch['extractedIntent.district'] = dealerDistrict;

    const [chatByBrand, chatByType] = await Promise.all([
      ChatLog.aggregate([
        { $match: { ...chatMatch, 'extractedIntent.brand': { $exists: true, $ne: null } } },
        { $group: { _id: '$extractedIntent.brand', count: { $sum: 1 } } },
        { $sort: { count: -1 } }, { $limit: 8 },
      ]),
      ChatLog.aggregate([
        { $match: { ...chatMatch, 'extractedIntent.vehicleType': { $exists: true, $ne: null } } },
        { $group: { _id: '$extractedIntent.vehicleType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      hasLocation: true,
      radiusKm: DEMAND_RADIUS_KM,
      windowDays: WINDOW_DAYS,
      dealerDistrict: dealerDistrict || null,
      savedSearchDemand: {
        totalNearby: nearbySearches.length,
        stillUnmatched: unmatchedNearby.length,
        topBrandsWanted: tally(unmatchedNearby, 'brand'),
        topTypesWanted: tally(unmatchedNearby, 'vehicleType'),
        budgetBands: budgetTally,
      },
      chatSearchDemand: {
        // Only meaningful once the dealer has a district to match against
        // — with none, this would silently return platform-wide numbers
        // mislabeled as "near you", which is worse than showing nothing.
        scoped: !!dealerDistrict,
        topBrandsAsked: chatByBrand.map((b) => ({ key: b._id, count: b.count })),
        topTypesAsked: chatByType.map((t) => ({ key: t._id, count: t.count })),
      },
    });
  } catch (err) {
    return sendApiError(res, err, 'dealer/demand');
  }
};

export default authenticate(handler);
