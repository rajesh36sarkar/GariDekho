import mongoose from 'mongoose';

// One document per AI-assistant turn (a user message + Claude's reply).
// Kept intentionally light — just enough for the Accounts/Management admin
// dashboard to see aggregated demand signals (which brands/types/districts
// people are actually asking about), not a full transcript store.
const chatLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // null for logged-out visitors
  message: { type: String, required: true, maxlength: 1000 },
  reply: { type: String, maxlength: 4000 },
  // Structured intent the assistant extracted via tool-use, e.g.
  // { vehicleType: 'bike', brand: 'Honda', district: 'Nadia', maxPrice: 60000 }.
  // This is what the admin insights aggregation groups by — much more
  // useful than trying to text-mine free-form messages.
  extractedIntent: { type: mongoose.Schema.Types.Mixed, default: {} },
  resultCount: { type: Number, default: 0 },
}, { timestamps: true });

chatLogSchema.index({ createdAt: -1 });

export default mongoose.models.ChatLog || mongoose.model('ChatLog', chatLogSchema);
