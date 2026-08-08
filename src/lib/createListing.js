import Vehicle from '@/models/Vehicle';
import { matchSavedSearches } from '@/lib/savedSearchMatch';
import { findLikelyDuplicate } from '@/lib/duplicateDetection';
import { notifyDealerFollowers } from '@/lib/dealerFollowNotify';
import { PRIORITY_POST } from '@/lib/constants';

/**
 * Creates a Vehicle and runs every side effect a new listing needs —
 * duplicate detection, saved-search matching, dealer-follower
 * notifications. Extracted from the free-posting route
 * (/api/listings/index.js) so the NEW paid-posting path
 * (grantPurchasedEffect's 'listing_post' branch in lib/paymentEffects.js)
 * creates listings through the exact same logic rather than a second,
 * drift-prone copy of it. The two paths differ only in WHEN this runs —
 * immediately for a free post, only after payment succeeds for a
 * boosted one — never in WHAT it does once it runs.
 *
 * @param {Object} params
 * @param {import('mongoose').Document} params.user - the seller, already loaded
 * @param {Object} params.fields - vehicleType/brand/model/year/kmsDriven/price/description/images/location/district
 * @param {'individual'|'dealer'|'both'} params.visibility
 * @param {'free'|'boosted'} params.postType
 * @returns {Promise<import('mongoose').Document>} the created Vehicle
 */
export async function createListingWithEffects({ user, fields, visibility, postType }) {
  const { vehicleType, brand, model, year, kmsDriven, price, description, images, location, district } = fields;

  const isBoosted = postType === 'boosted';
  const boostExpiresAt = isBoosted
    ? new Date(Date.now() + PRIORITY_POST.days * 24 * 60 * 60 * 1000)
    : null;

  const vehicle = await Vehicle.create({
    seller: user._id,
    // Derived from the seller's own account role, never from the
    // request body — see the identical reasoning this comment already
    // had in listings/index.js before this was extracted.
    sellerType: user.role === 'dealer' ? 'dealer' : 'individual',
    vehicleType,
    brand,
    model,
    year,
    kmsDriven,
    price,
    description,
    images,
    location: { type: 'Point', coordinates: [location.lng, location.lat] },
    district: district || user.district || null,
    visibility,
    postType,
    // A boosted post is immediately featured/prioritized — same
    // mechanism the existing "Bump to Top" purchase uses (see
    // paymentEffects.js's priority_post branch), just applied at
    // creation time instead of after the fact.
    ...(isBoosted ? {
      priorityBoost: { active: true, expiresAt: boostExpiresAt },
      isFeatured: true,
      featuredUntil: boostExpiresAt,
    } : {}),
  });

  user.activeListings += 1;
  await user.save();

  // Same-seller duplicate check — awaited for the same Vercel-safety
  // reasoning documented at every other call site of this kind in this
  // codebase (an unawaited promise can be frozen/killed the instant the
  // response is sent on a serverless runtime).
  const duplicateOf = await findLikelyDuplicate(vehicle);
  if (duplicateOf) {
    vehicle.possibleDuplicateOf = duplicateOf;
    await vehicle.save();
  }

  await matchSavedSearches(vehicle);

  if (user.role === 'dealer') {
    await notifyDealerFollowers(vehicle, user);
  }

  return vehicle;
}
