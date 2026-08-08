import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Copied from the seller's role at creation time (see
  // /api/listings/index.js) — same reasoning as `district` below: lets
  // the homepage's "Shops near you" / "Individual sellers near you"
  // split filter fast on an indexed field instead of populating every
  // candidate's seller just to check .role. A seller's role essentially
  // never changes after signup, so this doesn't need to be kept in sync
  // beyond creation time; run `node scripts/backfill-seller-type.js` once
  // after deploying this to fill it in for listings created before this
  // field existed.
  sellerType: { type: String, enum: ['individual', 'dealer'], required: true },
  vehicleType: { type: String, enum: ['bike', 'scooter', 'car'], required: true },
  brand: { type: String, required: true },
  model: String,
  year: Number,
  kmsDriven: Number,
  price: { type: Number, required: true },
  description: String,
  images: [{ url: String, publicId: String }],
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  // Copied from the seller's district at creation time (see
  // /api/listings/index.js) so search/ranking can prioritize same-district
  // results without joining to User on every query.
  district: { type: String, default: null },
  status: { type: String, enum: ['active', 'sold', 'inactive'], default: 'active' },
  isFeatured: { type: Boolean, default: false },
  featuredUntil: { type: Date, default: null },
  // Paid "Bump to Top" (₹99 / 7 days, see lib/constants.js PRIORITY_POST).
  // Distinct from isFeatured/featuredUntil (the older admin-manual-grant
  // mechanism) so the two can be reported on separately — a listing can in
  // principle have both.
  priorityBoost: {
    active: { type: Boolean, default: false },
    expiresAt: { type: Date, default: null },
  },
  // Incremented on every GET /api/listings/[id] that ISN'T the seller
  // viewing their own listing (see that route for the exclusion logic).
  // Deliberately a simple raw counter, not deduplicated per visitor/session
  // — at this app's scale (a regional classifieds site) a rough "how much
  // attention is this getting" signal is what dealer analytics actually
  // needs; building real unique-visitor tracking would be effort spent
  // on precision nobody asked for. Existed nowhere before dealer
  // analytics needed it — see /api/dealer/analytics.
  viewCount: { type: Number, default: 0 },

  // Set at creation time if this listing looks like a same-seller repost
  // of one of their own other active listings (see
  // lib/duplicateDetection.js) — same brand/model/year and a price
  // within a small tolerance. Deliberately scoped to SAME-SELLER matches
  // only, not cross-seller "these might be the same physical vehicle"
  // matching — that's a much fuzzier problem (two people can legitimately
  // sell genuinely identical common models, e.g. two different Hero
  // Splendors) and not attempted here. This flags the far more
  // reliable, common pattern: one seller accidentally or deliberately
  // posting the same vehicle twice.
  possibleDuplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
  duplicateReviewed: { type: Boolean, default: false }, // admin dismissed the flag, or confirmed it — see admin/duplicate-listings

  // Who can see this listing in search/feed — chosen by the seller at
  // posting time (trust/verification overhaul, Phase D). 'both' is the
  // default and matches how every listing behaved before this field
  // existed. A seller might choose 'dealer' for, say, a bulk/wholesale
  // vehicle they only want other dealers seeing, or 'individual' to
  // avoid competing dealers scouting their price.
  visibility: { type: String, enum: ['individual', 'dealer', 'both'], default: 'both' },

  // Chosen by the seller at posting time, alongside visibility: 'free'
  // uses their monthly free-post allowance (see User.freePostsUsed) with
  // no boost; 'boosted' costs ₹99 (see lib/constants.js PRIORITY_POST)
  // and grants the same priority/featured treatment as the older
  // "Bump to Top" post-hoc purchase — just applied immediately at
  // creation instead of bought later for an existing listing. Both
  // purchase paths converge on the same priorityBoost/isFeatured fields
  // below, so ranking/display code never needs to know which path a
  // listing's boost came from.
  postType: { type: String, enum: ['free', 'boosted'], default: 'free' },
}, { timestamps: true });

vehicleSchema.index({ location: '2dsphere' });
vehicleSchema.index({ seller: 1, status: 1 });
vehicleSchema.index({ district: 1, status: 1 });
// Supports the homepage's per-type feed (status + sellerType, newest
// first) when no geo coordinates are available to filter by, and speeds
// up the equality part of the filter even when they are.
vehicleSchema.index({ sellerType: 1, status: 1, createdAt: -1 });
// Admin duplicate-listings queue: "flagged, not yet reviewed" (see
// /api/admin/duplicate-listings and lib/duplicateDetection.js).
vehicleSchema.index({ possibleDuplicateOf: 1, duplicateReviewed: 1 });

export default mongoose.models.Vehicle || mongoose.model('Vehicle', vehicleSchema);