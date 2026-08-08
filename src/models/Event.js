import mongoose from 'mongoose';

// One document per logged user action — the groundwork Phase 3 of the
// roadmap needs (personalized feed, buyer-intent scoring, matching-
// algorithm tuning) all depend on having real behavior history to work
// from, which didn't exist anywhere in this codebase before now.
//
// Deliberately NOT a replacement for the feature-specific records that
// already capture some of this with more context of their own:
//   - Wishlist   already timestamps saves/unsaves (Phase 1.1)
//   - Lead       already timestamps Call/WhatsApp contact clicks, with
//                dealer/buyer/vehicle context (Phase 1.4)
//   - ChatLog    already timestamps AI-assistant search turns with
//                extracted intent (pre-existing)
// Logging those AGAIN here would just be two sources of truth for the
// same fact, with no benefit. This collection exists for what genuinely
// had NO record anywhere:
//   - 'view'   — a listing detail page load (Vehicle.viewCount is a
//                running total with no per-event timestamp, so "views
//                over time" was explicitly flagged as not buildable in
//                Phase 2.1 — this is what closes that gap)
//   - 'search' — a manual filter search (brand/price/type/radius on the
//                home page) — NOT covered by ChatLog, which only logs
//                the AI assistant path. This was a genuine, larger gap:
//                most searches on this app are plain filters, not AI
//                chat, and none of them were logged anywhere.
//
// Kept intentionally light (a type + a few optional refs + a flexible
// metadata bag), matching ChatLog's own "just enough for aggregation,
// not a full audit trail" philosophy — this is input for future
// analysis, not a compliance log.
const eventSchema = new mongoose.Schema({
  type: { type: String, enum: ['view', 'search'], required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // null for logged-out visitors — most views/searches on a marketplace happen pre-login
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null }, // set for 'view', null for 'search'
  // Free-form, shaped differently per type:
  //   view:   {} (the vehicle ref above is the whole point)
  //   search: { vehicleType, brand, minPrice, maxPrice, year, district, radius, resultCount }
  // Mixed rather than a rigid sub-schema for the same reason
  // ChatLog.extractedIntent is Mixed — the shape of "what a search
  // looked like" may need new fields before this model does.
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

// Two access patterns this needs to serve well:
//   1. "every view for vehicle X, over time" — powers a real views-over-
//      time chart once Phase 3 gets there (see dealer/analytics.js's
//      current honest omission of exactly this).
//   2. "every event in the last N days, for demand/feed aggregation" —
//      powers broader Phase 3 work (personalized feed input, matching-
//      algorithm tuning data).
eventSchema.index({ vehicle: 1, type: 1, createdAt: -1 });
eventSchema.index({ type: 1, createdAt: -1 });
// TTL: raw events aren't kept forever — 180 days is enough runway to
// accumulate real Phase 3 training/aggregation data without this
// collection growing without bound on a marketplace with continuous
// traffic. Aggregated outputs (viewCount, analytics summaries) already
// persist independently of this collection, so expiring raw events here
// doesn't lose anything already surfaced elsewhere.
eventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

export default mongoose.models.Event || mongoose.model('Event', eventSchema);
