import mongoose from 'mongoose';

// One row per buyer inquiry to a dealer. Created automatically the
// moment a signed-in buyer taps Call or WhatsApp on a dealer's listing
// (see /api/leads and ListingDetail.jsx) — the dealer never has to do
// anything for a lead to appear, same as your own product brief's
// "every inquiry becomes a lead" framing.
//
// Deliberately dealer-only (never created for an individual seller's
// listing) — this is CRM infrastructure for your paying customers
// specifically, not a general "contact log" for every seller. See
// /api/leads/index.js for where that's enforced.
//
// Requires an identified buyer (req.user from an authenticated request) —
// there's no guest/anonymous lead tracking. A logged-out visitor can
// still tap Call/WhatsApp and reach the dealer; it just won't appear in
// the dealer's CRM. Tracking anonymous inquiries would need a
// fundamentally different, session-based design and isn't attempted here.
const leadSchema = new mongoose.Schema({
  dealer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },

  // How this lead first reached the dealer. A buyer could contact via
  // multiple channels over time (see the de-dupe note on contactCount
  // below); this records only the first one, as a quick-glance signal in
  // the dealer's lead list — full history isn't tracked field-by-field the
  // way `notes` free text can capture it if the dealer wants to.
  contactMethod: { type: String, enum: ['call', 'whatsapp', 'chat'], required: true },

  // Snapshotted at creation time so the lead's buyer-facing details stay
  // stable even if the buyer later edits their profile name — a CRM
  // entry should read the way it did when the inquiry happened, the same
  // reasoning Vehicle.sellerType is snapshotted rather than looked up live.
  buyerName: { type: String, default: null },
  buyerPhone: { type: String, default: null },

  // Mirrors the stages from your own product brief (Dealer Dashboard doc,
  // "Lead Management (CRM)") — New → Contacted → Negotiating → Won/Lost.
  // Dealer-editable; always starts at 'new'.
  status: { type: String, enum: ['new', 'contacted', 'negotiating', 'won', 'lost'], default: 'new' },
  notes: { type: String, default: '' },

  // How many times this same buyer has reached out about this same
  // vehicle (via either channel) — incremented instead of creating a
  // duplicate lead row on a repeat Call/WhatsApp click. Gives the dealer
  // a cheap "how interested are they really" signal without a separate
  // interaction-log collection.
  contactCount: { type: Number, default: 1 },
  lastContactedAt: { type: Date, default: Date.now },
}, { timestamps: true });

// Primary dealer-CRM query: "this dealer's leads, newest activity first".
leadSchema.index({ dealer: 1, lastContactedAt: -1 });
// Enforces the de-dupe described above: one lead row per (buyer, vehicle)
// pair, regardless of how many times or which channel they used.
leadSchema.index({ buyer: 1, vehicle: 1 }, { unique: true });

export default mongoose.models.Lead || mongoose.model('Lead', leadSchema);
