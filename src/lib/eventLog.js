import Event from '@/models/Event';

/**
 * Logs one event. Always fire-and-forget from the caller's point of
 * view (never awaited) — logging must never add latency to the actual
 * page load or search request it's describing, and losing an occasional
 * event to a race/restart is an acceptable tradeoff for analytics input,
 * the same reasoning Vehicle.viewCount's own increment already uses in
 * /api/listings/[id].js.
 *
 * Never throws — a logging failure must never surface as a broken
 * request for the user action that triggered it.
 */
export function logEvent({ type, userId = null, vehicleId = null, metadata = {} }) {
  Event.create({ type, user: userId, vehicle: vehicleId, metadata }).catch((err) => {
    console.error(`logEvent(${type}) failed`, err.message);
  });
}
