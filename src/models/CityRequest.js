import mongoose from 'mongoose';

// A lead from someone outside any active ServiceArea who hit the "not
// available in your area yet" screen and asked to be notified. Lives in
// its own collection (rather than, say, a Google Form) specifically so it
// shows up in the admin panel grouped by requested city — see
// /api/admin/city-requests — which is meant to double as your actual
// expansion signal: whichever city has the most requests is the
// data-backed answer to "where do we launch next."
const cityRequestSchema = new mongoose.Schema({
  requestedCity: { type: String, required: true, trim: true },
  contactName: { type: String, required: true, trim: true },
  contactPhone: { type: String, default: null },
  contactEmail: { type: String, default: null },
  message: { type: String, default: '', maxlength: 500 },
  // Captured from the browser at submit time if geolocation was granted —
  // optional, but when present it lets an admin pre-fill a new
  // ServiceArea's centerPoint accurately instead of guessing coordinates
  // for "Siliguri" by hand. See the 'convertedToActive' action in
  // /api/admin/city-requests/[id].js.
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: null },
  },
  status: { type: String, enum: ['new', 'contacted', 'resolved', 'convertedToActive'], default: 'new' },
  adminNotes: { type: String, default: '' },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: { type: Date, default: null },
}, { timestamps: true });

cityRequestSchema.index({ status: 1, requestedCity: 1 });

export default mongoose.models.CityRequest || mongoose.model('CityRequest', cityRequestSchema);
