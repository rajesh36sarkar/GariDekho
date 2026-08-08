import mongoose from 'mongoose';

// A buyer rates a seller (1-5 stars) after a contact/transaction. One
// document per (rater, ratee) pair — rating the same person again updates
// their existing rating rather than stacking a second one, so a single
// person can't tank (or inflate) someone's average by repeating themselves.
const ratingSchema = new mongoose.Schema({
  rater: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ratee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
  stars: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, maxlength: 500 },

  // The rated seller's own reply to this specific review — one reply per
  // review, editable (re-submitting overwrites rather than stacking,
  // matching how the rating itself works). Distinct from a comment
  // thread: this is "the business responding to feedback", not an
  // open conversation.
  sellerReply: { type: String, maxlength: 500, default: null },
  sellerRepliedAt: { type: Date, default: null },

  // Per-review "this looks fake/abusive" reports — deliberately separate
  // from User.isFlaggedForRating (see ranking.js RATING_FLAG_THRESHOLD),
  // which is an automatic signal from a LOW AVERAGE across many ratings.
  // This is the opposite kind of signal: a specific person flagging a
  // specific review's content, regardless of what it did to the average
  // (a report can be filed against a 5-star review just as easily as a
  // 1-star one — e.g. a competitor posting fake positive reviews for
  // themselves). Kept as a sub-array (who + why + when) rather than a
  // single boolean so the admin queue has enough context to judge intent,
  // and so the same person reporting twice doesn't double-count (see the
  // de-dupe check in the report endpoint).
  reports: [{
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, maxlength: 300, default: '' },
    createdAt: { type: Date, default: Date.now },
  }],
  // Set once an admin has reviewed the report(s) and decided to keep the
  // review visible despite them — hides it from the admin queue without
  // deleting the report history, so a dismissed report doesn't keep
  // resurfacing every time the queue is checked.
  reportDismissed: { type: Boolean, default: false },
}, { timestamps: true });

ratingSchema.index({ rater: 1, ratee: 1 }, { unique: true });
ratingSchema.index({ ratee: 1 });
// Admin queue: "reviews with at least one report, not yet dismissed" —
// see /api/admin/reported-reviews.
ratingSchema.index({ 'reports.0': 1, reportDismissed: 1 });

export default mongoose.models.Rating || mongoose.model('Rating', ratingSchema);
