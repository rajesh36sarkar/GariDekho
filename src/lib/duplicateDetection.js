import Vehicle from '@/models/Vehicle';

// Price tolerance for treating two listings as "the same asking price"
// for duplicate-detection purposes — a seller re-posting the same
// vehicle rarely types the exact same price twice (₹85,000 vs ₹85,500),
// so an exact match would miss real duplicates. 3% is loose enough to
// catch that, tight enough not to conflate two genuinely different
// vehicles of the same brand/model/year that happen to be priced
// similarly.
const PRICE_TOLERANCE_FRACTION = 0.03;

/**
 * Checks whether a newly created vehicle looks like the same seller's
 * repost of one of their own other ACTIVE listings — same brand, model,
 * year, and a price within PRICE_TOLERANCE_FRACTION. Deliberately
 * scoped to same-seller matches only (see Vehicle model's
 * possibleDuplicateOf comment for why cross-seller matching isn't
 * attempted).
 *
 * Called from /api/listings/index.js right after a new Vehicle is
 * created. Returns the matched vehicle's _id (to store as
 * possibleDuplicateOf) or null. Never throws — a detection bug must
 * never block a listing from being created, same reasoning every other
 * best-effort side-effect in this codebase follows (notifications,
 * saved-search matching, view logging).
 */
export async function findLikelyDuplicate(vehicle) {
  try {
    if (!vehicle.brand || !vehicle.model || !vehicle.year) return null; // not enough to compare on

    const priceMin = vehicle.price * (1 - PRICE_TOLERANCE_FRACTION);
    const priceMax = vehicle.price * (1 + PRICE_TOLERANCE_FRACTION);

    const match = await Vehicle.findOne({
      _id: { $ne: vehicle._id },
      seller: vehicle.seller,
      status: 'active',
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
      price: { $gte: priceMin, $lte: priceMax },
    }).select('_id');

    return match?._id || null;
  } catch (err) {
    console.error('findLikelyDuplicate failed', err.message);
    return null;
  }
}
