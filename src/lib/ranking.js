// The ranking algorithm behind search, "My District" ordering, and what the
// AI assistant recommends. Deliberately done as plain JS over an
// already-fetched candidate list rather than a MongoDB aggregation pipeline
// — at this app's scale (a regional classifieds site, not a national one)
// that's simpler to reason about and verify by hand than a multi-stage
// aggregation, and it's easy to move server-side later if you ever have
// tens of thousands of simultaneously active listings to rank.
//
// Sort order, from most to least important (see README "Ranking algorithm"
// section for the product reasoning):
//   1. Same district as the buyer ranks above every other district.
//   2. Within a district tier: an active paid "Bump to Top" boost ranks
//      above an active dealer subscription, which ranks above a plain
//      unsubscribed listing.
//   3. Distance from the buyer (closer first), when we know their coordinates.
//   4. Newest first, as the final tiebreaker.
//
// A regular, unsubscribed seller's listing is never hidden or excluded by
// this — it's always in the results, just not pushed to the front the way
// a boosted or subscribed one is. That's the "still get buyers, just not
// pushed for fast selling" behavior described in the product brief.

import { haversineKm } from '@/lib/geo';

export function isPriorityActive(vehicle) {
  return !!(
    vehicle?.priorityBoost?.active &&
    vehicle?.priorityBoost?.expiresAt &&
    new Date(vehicle.priorityBoost.expiresAt) > new Date()
  );
}

export function isSubscribedSeller(seller) {
  return seller?.role === 'dealer' && seller?.subscription?.status === 'active';
}

/**
 * @param {Array} vehicles - Vehicle docs with `seller` populated (needs role + subscription.status)
 * @param {Object} opts
 * @param {string|null} opts.buyerDistrict
 * @param {[number, number]|null} opts.buyerCoords - [lng, lat]
 * @param {{vehicleTypes?: string[], brands?: string[]}|null} opts.buyerPreferences - from
 *   User.preferences (see models/User.js SECTION 3). A soft bias only — see comment below.
 * @returns {Array} the same vehicles, re-ordered
 */
export function rankVehicles(vehicles, { buyerDistrict = null, buyerCoords = null, buyerPreferences = null } = {}) {
  const scored = vehicles.map((v) => {
    const seller = v.seller || {};
    const districtRank = buyerDistrict && v.district && v.district === buyerDistrict ? 0 : 1;
    const tierRank = isPriorityActive(v) ? 0 : isSubscribedSeller(seller) ? 1 : 2;
    // Deliberately ranked AFTER tierRank, not before: a stated interest is
    // a nudge, not something that should let an unboosted listing outrank
    // a seller who paid for Priority Boost or a dealer subscription — that
    // would undermine the thing they paid for. Ahead of plain distance,
    // though, so a genuine interest match still has a real, visible effect
    // rather than being lost in the noise.
    const matchesInterest =
      (buyerPreferences?.vehicleTypes?.length && buyerPreferences.vehicleTypes.includes(v.vehicleType)) ||
      (buyerPreferences?.brands?.length && buyerPreferences.brands.includes(v.brand));
    const interestRank = matchesInterest ? 0 : 1;
    let distanceKm = null;
    if (buyerCoords && Array.isArray(v.location?.coordinates) && v.location.coordinates.length === 2) {
      distanceKm = haversineKm(buyerCoords, v.location.coordinates);
    }
    return { vehicle: v, districtRank, tierRank, interestRank, distanceKm };
  });

  scored.sort((a, b) => {
    if (a.districtRank !== b.districtRank) return a.districtRank - b.districtRank;
    if (a.tierRank !== b.tierRank) return a.tierRank - b.tierRank;
    if (a.interestRank !== b.interestRank) return a.interestRank - b.interestRank;
    if (a.distanceKm != null && b.distanceKm != null && Math.abs(a.distanceKm - b.distanceKm) > 0.05) {
      return a.distanceKm - b.distanceKm;
    }
    return new Date(b.vehicle.createdAt) - new Date(a.vehicle.createdAt);
  });

  return scored.map((s) => s.vehicle);
}

// A seller is surfaced in the admin "Flagged sellers" queue once they have
// enough ratings for an average to be meaningful (not a single angry
// 1-star from someone with a grudge) AND that average has dropped below 3.
export const RATING_FLAG_THRESHOLD = { minCount: 3, maxAverage: 3.0 };

// Safety cap on how many candidate documents get pulled out of Mongo before
// scoring/sorting in application code. Generous for a regional marketplace;
// revisit (move to a $geoNear/$addFields aggregation) if a single search's
// matching set regularly exceeds this.
export const MAX_RANKING_CANDIDATES = 500;
