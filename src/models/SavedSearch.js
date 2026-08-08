import mongoose from 'mongoose';

// One row per saved search. Created either explicitly ("notify me when a
// matching bike appears") or implicitly whenever a signed-in user's search
// returns zero results and they opt in via the prompt (see
// SearchFilters.jsx / index.jsx) — both paths land here the same way.
//
// Filter fields deliberately mirror /api/listings/search's own query
// params (type, brand, minPrice, maxPrice, year) so matching a new
// Vehicle against a saved search is a straight field-by-field comparison
// against the same shape the search endpoint already filters on — see
// lib/savedSearchMatch.js.
const savedSearchSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  // Filter criteria — all optional; an unset field means "any". Matches
  // the enum values in lib/constants.js (VEHICLE_TYPES) but isn't
  // constrained to an enum here on purpose, same reasoning as
  // User.preferences.howHeard: keeps this model decoupled from that list
  // changing over time.
  vehicleType: { type: String, default: null },
  brand: { type: String, default: null },
  minPrice: { type: Number, default: null },
  maxPrice: { type: Number, default: null },
  year: { type: Number, default: null },

  // Location scope for matching — optional. When coordinates are present,
  // matching uses radiusKm (haversine distance, same calculation
  // lib/ranking.js and the service-area check already use). When absent,
  // the search is unscoped by location (matches nationwide, or rather
  // "wherever GariDekho currently operates" — matches your current
  // city-gated launch reality without hardcoding it here).
  location: {
    type: { type: String, enum: ['Point'], default: undefined },
    coordinates: { type: [Number], default: undefined },
  },
  radiusKm: { type: Number, default: 20 },
  district: { type: String, default: null }, // human-readable label for display only; matching uses coordinates+radius

  // Human-readable label built at creation time (e.g. "Bike · Hero ·
  // under ₹80,000") so the dashboard list and notification body don't
  // need to reconstruct one from the individual filter fields every time.
  label: { type: String, required: true },

  // Set whenever a match fires a notification — lets the dashboard show
  // "Last matched 2 days ago" and, more importantly, lets the matcher
  // avoid re-notifying about the exact same listing twice (see
  // notifiedVehicles below) without needing to keep an unbounded list for
  // very old searches.
  lastMatchedAt: { type: Date, default: null },
  // Small bounded list of vehicle ids already notified for, so the same
  // brand-new listing doesn't trigger two notifications if the matcher
  // ever ran twice for some reason (e.g. a retried request). Capped at
  // 200 and trimmed oldest-first — this is a de-dupe guard, not a
  // permanent match history, so it doesn't need to grow forever.
  notifiedVehicles: { type: [mongoose.Schema.Types.ObjectId], default: [] },

  active: { type: Boolean, default: true }, // lets a user pause a saved search without deleting it
}, { timestamps: true });

savedSearchSchema.index({ user: 1, createdAt: -1 });
// Matching runs "for every active saved search, does this new vehicle
// match" on every single new listing — this compound index lets that
// query (see lib/savedSearchMatch.js) narrow straight to the relevant
// rows instead of scanning every active saved search regardless of type.
savedSearchSchema.index({ active: 1, vehicleType: 1 });
savedSearchSchema.index({ location: '2dsphere' }, { sparse: true });

export default mongoose.models.SavedSearch || mongoose.model('SavedSearch', savedSearchSchema);
