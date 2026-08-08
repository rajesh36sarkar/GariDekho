import mongoose from 'mongoose';

// One row per saved item. A single collection covers both "save a
// vehicle" and "save a dealer" (rather than two collections, or two
// array fields on User) because the access patterns are identical —
// list-for-user, toggle-on/off, check-if-saved — and a user's total
// saved-item count is a single query either way. Exactly one of
// `vehicle` / `dealer` is set per document; which one tells you the type.
const wishlistSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
  dealer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

// Primary list query: "this user's saved vehicles/dealers, newest first".
wishlistSchema.index({ user: 1, createdAt: -1 });
// Enforce "can't save the same vehicle twice" and make the toggle's
// existence-check a fast indexed lookup. Partial indexes (rather than one
// compound unique index across both fields) because most documents have
// one of the two fields as null, and Mongo would otherwise treat multiple
// nulls in the other field as colliding — see the `dealer` index below for
// the same reasoning.
wishlistSchema.index(
  { user: 1, vehicle: 1 },
  { unique: true, partialFilterExpression: { vehicle: { $type: 'objectId' } } }
);
wishlistSchema.index(
  { user: 1, dealer: 1 },
  { unique: true, partialFilterExpression: { dealer: { $type: 'objectId' } } }
);

export default mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema);
