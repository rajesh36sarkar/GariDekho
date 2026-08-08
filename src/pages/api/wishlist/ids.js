import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Wishlist from '@/models/Wishlist';
import { sendApiError } from '@/lib/apiError';

// GET /api/wishlist/ids  →  { vehicleIds: [...], dealerIds: [...] }
// A cheap companion to GET /api/wishlist (which returns fully populated
// documents for the dashboard's saved-items view). This route exists so
// listing cards scattered across search results, the home feed, and
// dealer profile pages can each show a filled/outline save icon without
// every card issuing its own request — the page fetches this once and
// checks membership locally (see useWishlistIds hook).
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  try {
    // Capped generously at 1000 — this route is meant to give the
    // client a complete membership set for cheap per-card "is this
    // saved" checks (see hooks/useWishlistIds.js), so unlike the other
    // wishlist routes above it deliberately isn't capped as tightly —
    // but still shouldn't be truly unbounded. Found missing during a
    // full codebase re-audit.
    const saved = await Wishlist.find({ user: req.user._id }).select('vehicle dealer').limit(1000);
    const vehicleIds = saved.filter((w) => w.vehicle).map((w) => String(w.vehicle));
    const dealerIds = saved.filter((w) => w.dealer).map((w) => String(w.dealer));

    res.json({ vehicleIds, dealerIds });
  } catch (err) {
    return sendApiError(res, err, 'wishlist/ids');
  }
};

export default authenticate(handler);
