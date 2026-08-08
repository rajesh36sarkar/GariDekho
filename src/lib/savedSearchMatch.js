import SavedSearch from '@/models/SavedSearch';
import { notifyUser } from '@/lib/notifications';
import { haversineKm } from '@/lib/geo';

// How many vehicle ids to remember per saved search for de-duping repeat
// notifications (see SavedSearch.notifiedVehicles) — bounded so this
// never grows without limit for a long-lived saved search.
const MAX_NOTIFIED_HISTORY = 200;

function matchesFilters(vehicle, search) {
  if (search.vehicleType && vehicle.vehicleType !== search.vehicleType) return false;
  if (search.brand && vehicle.brand?.toLowerCase() !== search.brand.toLowerCase()) return false;
  if (search.minPrice != null && vehicle.price < search.minPrice) return false;
  if (search.maxPrice != null && vehicle.price > search.maxPrice) return false;
  if (search.year != null && vehicle.year !== search.year) return false;

  // Location scope, only if the saved search actually has coordinates —
  // an unscoped saved search (no location saved) matches regardless of
  // where the listing is, same as leaving the radius filter untouched in
  // a live search would.
  const savedCoords = search.location?.coordinates;
  if (Array.isArray(savedCoords) && savedCoords.length === 2) {
    const vehicleCoords = vehicle.location?.coordinates;
    if (!Array.isArray(vehicleCoords) || vehicleCoords.length !== 2) return false;
    const distanceKm = haversineKm(savedCoords, vehicleCoords);
    if (distanceKm > (search.radiusKm || 20)) return false;
  }

  return true;
}

/**
 * Call this right after a new Vehicle is created (see
 * /api/listings/index.js). Finds every active saved search it matches and
 * pushes a notification via the existing FCM pipeline (lib/notifications.js).
 *
 * Should be awaited by the caller, same as every other notifyUser() call
 * site in this app (paymentEffects.js, ratings/index.js) — on Vercel's
 * serverless runtime, an unawaited promise risks being frozen/killed once
 * the response is sent. Errors here are logged, never thrown, for the
 * same reason notifyUser() itself never throws — a notification failure
 * must never turn into a failed listing creation.
 *
 * @param {import('mongoose').Document} vehicle - a freshly created Vehicle doc
 */
export async function matchSavedSearches(vehicle) {
  try {
    const candidates = await SavedSearch.find({
      active: true,
      $or: [
        { vehicleType: null }, { vehicleType: vehicle.vehicleType },
      ],
    });

    const matched = candidates.filter((search) => matchesFilters(vehicle, search));

    for (const search of matched) {
      // Skip if this exact vehicle already triggered a notification for
      // this saved search (defensive de-dupe — see notifiedVehicles doc
      // comment on the model).
      if (search.notifiedVehicles.some((id) => String(id) === String(vehicle._id))) continue;

      // Don't notify a seller about their own new listing matching their
      // own saved search — not useful, and mildly confusing.
      if (String(search.user) === String(vehicle.seller)) continue;

      await notifyUser(search.user, {
        title: 'A vehicle matching your search is now available! 🎯',
        body: `${search.label} — new listing just posted.`,
        data: { type: 'saved_search_match', vehicleId: String(vehicle._id), savedSearchId: String(search._id) },
      });

      search.notifiedVehicles.push(vehicle._id);
      if (search.notifiedVehicles.length > MAX_NOTIFIED_HISTORY) {
        search.notifiedVehicles = search.notifiedVehicles.slice(-MAX_NOTIFIED_HISTORY);
      }
      search.lastMatchedAt = new Date();
      await search.save();
    }
  } catch (err) {
    // Never let a matching/notification bug affect the listing-creation
    // request that triggered this — see notifyUser() for the same
    // reasoning applied one layer up.
    console.error('matchSavedSearches failed', err.message);
  }
}
