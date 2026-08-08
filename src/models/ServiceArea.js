import mongoose from 'mongoose';

// Controls exactly which parts of West Bengal the app is actually usable
// in — see /api/service-areas/check.js (the gate every visitor passes
// through) and /api/admin/service-areas/* (the CRUD an admin uses to turn
// a city on/off, no redeploy needed). One document per launched-or-planned
// city.
//
// Deliberately a circle (centerPoint + radiusKm), not a real district
// polygon: it needs no external GIS boundary data, and the distance check
// is the exact same haversine math already used for listing search (see
// lib/geo.js). Upgrading a specific city to a real polygon later is a data
// change, not an architecture change, if a circle ever stops fitting its
// shape well.
const serviceAreaSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, // e.g. "Kolkata"
  // Matches the DISTRICTS list in lib/constants.js where possible, so a
  // launched area lines up with the district strings already stored on
  // User/Vehicle — but left as free text (not a hard enum) since a
  // service area doesn't have to be exactly one district (a launch could
  // cover parts of two neighboring ones via radius).
  district: { type: String, default: null },
  centerPoint: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [lng, lat]
  },
  radiusKm: { type: Number, required: true, default: 20, min: 1, max: 200 },
  status: { type: String, enum: ['active', 'comingSoon', 'paused'], default: 'comingSoon' },
  launchedAt: { type: Date, default: null },
  // Freeform note for whoever's managing this list — e.g. "seeded with 12
  // dealer listings before going active on 3 Aug."
  notes: { type: String, default: '' },
}, { timestamps: true });

serviceAreaSchema.index({ centerPoint: '2dsphere' });
serviceAreaSchema.index({ status: 1 });

export default mongoose.models.ServiceArea || mongoose.model('ServiceArea', serviceAreaSchema);
