// Shared geo math. Pulled out of ranking.js so both the search-ranking
// code and the service-area gating check (src/pages/api/service-areas/check.js)
// use the exact same distance calculation instead of two copies drifting
// apart over time.

const EARTH_RADIUS_KM = 6371;

/**
 * Great-circle distance between two [lng, lat] points, in kilometers.
 */
export function haversineKm([lng1, lat1], [lng2, lat2]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}
