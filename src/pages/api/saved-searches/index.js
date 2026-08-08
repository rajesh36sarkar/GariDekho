import { authenticate } from '@/middleware/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import dbConnect from '@/lib/mongodb';
import SavedSearch from '@/models/SavedSearch';
import { VEHICLE_TYPES } from '@/lib/constants';
import { sendApiError } from '@/lib/apiError';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

// Builds the human-readable label stored on the doc (see model comment) —
// centralized here so the dashboard list and any future notification
// copy describe a saved search the same way. Falls back to "Any vehicle"
// when nothing but a location was set, since a bare radius with no other
// filter is still a meaningful saved search ("notify me about anything
// new near me").
function buildLabel({ vehicleType, brand, minPrice, maxPrice, year, district }) {
  const parts = [];
  if (vehicleType) parts.push(vehicleType.charAt(0).toUpperCase() + vehicleType.slice(1));
  if (brand) parts.push(brand);
  if (year) parts.push(String(year));
  if (minPrice != null && maxPrice != null) parts.push(`₹${Number(minPrice).toLocaleString('en-IN')}–₹${Number(maxPrice).toLocaleString('en-IN')}`);
  else if (maxPrice != null) parts.push(`under ₹${Number(maxPrice).toLocaleString('en-IN')}`);
  else if (minPrice != null) parts.push(`above ₹${Number(minPrice).toLocaleString('en-IN')}`);
  if (district) parts.push(`in ${district}`);
  return parts.length ? parts.join(' · ') : 'Any vehicle';
}

const handler = async (req, res) => {
  await dbConnect();

  if (req.method === 'GET') {
    try {
      // Capped at 200 — creation is already rate-limited (30/hour, see
      // the POST branch below), but that doesn't cap lifetime growth for
      // a long-running account. Found missing during a full codebase
      // re-audit.
      const searches = await SavedSearch.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(200);
      return res.json({ searches });
    } catch (err) {
      return sendApiError(res, err, 'saved-searches/list');
    }
  }

  if (req.method === 'POST') {
    // Trust/verification overhaul, Phase A.2 — a saved search persists
    // data tied to this account the same way a wishlist save does, so it
    // gets the same "saving" gate: profile must be complete, but this
    // doesn't need to wait on admin approval.
    if (computeNeedsProfileCompletion(req.user)) {
      return res.status(403).json({ error: 'Please complete your profile and verify your phone number first.', needsProfileCompletion: true });
    }
    try {
      // Rate-limit only creation, not the GET-list branch above — a user
      // reloading their dashboard shouldn't ever be able to trip this.
      const { allowed } = await checkRateLimit(`saved-search-create:${req.user._id}`, 30, 3600);
      if (!allowed) {
        return res.status(429).json({ error: 'Too many saved searches created — please wait a bit and try again.' });
      }

      const { vehicleType, brand, minPrice, maxPrice, year, lat, lng, radiusKm, district } = req.body || {};

      if (vehicleType && !VEHICLE_TYPES.includes(vehicleType)) {
        return res.status(400).json({ error: 'Invalid vehicleType' });
      }

      const hasCoords = lat != null && lng != null && !isNaN(Number(lat)) && !isNaN(Number(lng));

      const doc = {
        user: req.user._id,
        vehicleType: vehicleType || null,
        brand: brand?.trim() || null,
        minPrice: minPrice != null && minPrice !== '' ? Number(minPrice) : null,
        maxPrice: maxPrice != null && maxPrice !== '' ? Number(maxPrice) : null,
        year: year != null && year !== '' ? Number(year) : null,
        district: district || null,
        radiusKm: radiusKm != null ? Number(radiusKm) : 20,
      };
      if (hasCoords) {
        doc.location = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
      }
      doc.label = buildLabel(doc);

      const search = await SavedSearch.create(doc);
      return res.status(201).json({ search });
    } catch (err) {
      return sendApiError(res, err, 'saved-searches/create');
    }
  }

  return res.status(405).end();
};

export default authenticate(handler);
