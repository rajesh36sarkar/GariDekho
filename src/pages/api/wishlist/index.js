import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Wishlist from '@/models/Wishlist';
import { sendApiError } from '@/lib/apiError';

// GET /api/wishlist  →  { vehicles: [...], dealers: [...] }
// Returns fully populated vehicles/dealers (not just ids) so the
// dashboard can render them with the same ListingCard / dealer-tile
// components used elsewhere, without a second round-trip.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  try {
    // Capped at 300 each — found unbounded during a full codebase
    // re-audit. A very active user saving vehicles/dealers over a long
    // time otherwise has no ceiling here; 300 is generous for what
    // SavedItemsSection.jsx renders (a grid, not paginated).
    const [vehicleSaves, dealerSaves] = await Promise.all([
      Wishlist.find({ user: req.user._id, vehicle: { $ne: null } })
        .sort({ createdAt: -1 })
        .limit(300)
        .populate({
          path: 'vehicle',
          populate: { path: 'seller', select: 'name role subscription' },
        }),
      Wishlist.find({ user: req.user._id, dealer: { $ne: null } })
        .sort({ createdAt: -1 })
        .limit(300)
        .populate('dealer', 'name phoneNumber shop subscription ratingSummary isIdentityVerified'),
    ]);

    // A saved vehicle can point at a listing that was since deleted — filter
    // those out rather than showing a broken card. (Deleting a dealer
    // account isn't currently possible in this app, so no equivalent filter
    // is needed on the dealer side, but the same null-check pattern would
    // cover it if that ever changes.)
    const vehicles = vehicleSaves.filter((w) => w.vehicle).map((w) => w.vehicle);
    const dealers = dealerSaves.filter((w) => w.dealer).map((w) => w.dealer);

    res.json({ vehicles, dealers });
  } catch (err) {
    return sendApiError(res, err, 'wishlist/index');
  }
};

export default authenticate(handler);
