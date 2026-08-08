import mongoose from 'mongoose';

// One row per Razorpay transaction attempt. Created as 'pending' the
// moment we call Razorpay's Orders API, then updated to 'success'/'failed'
// either by the client-side verify call, the webhook, or the status
// reconciliation poll — never trust the browser payload alone without
// checking its signature (see lib/razorpay.js and pages/api/payments/razorpay/*).
const paymentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['subscription', 'priority_post', 'listing_post'], required: true },
  // Only set when type === 'subscription' — which tier/cycle was
  // purchased (see lib/subscriptionTiers.js and constants.js
  // SUBSCRIPTION_PLANS). Kept as separate fields rather than folding into
  // `type` as a combinatorial string like "subscription_pro_max_yearly"
  // — that gets unwieldy as more tiers/cycles are added, and this way
  // grantPurchasedEffect() (paymentEffects.js) can read them directly.
  tier: { type: String, enum: ['pro', 'pro_max'], default: null },
  billingCycle: { type: String, enum: ['monthly', 'yearly'], default: null },
  // Only set when type === 'priority_post' — which EXISTING listing the
  // boost applies to (the older "Bump to Top" purchase — the buyer
  // already has a live listing and is paying to boost it after the
  // fact).
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
  // Only set when type === 'listing_post' — the draft listing's fields,
  // held here until payment succeeds (trust/verification overhaul,
  // Phase D: paying ₹99 to post WITH a boost, chosen at posting time,
  // rather than paying to boost something that already exists). The
  // Vehicle itself is only created by grantPurchasedEffect() once this
  // payment settles — never before, so an unpaid draft never becomes a
  // real listing in the database. Mixed rather than a rigid sub-schema
  // since this just needs to round-trip back into
  // lib/createListing.js's `fields` shape unchanged.
  listingDraft: { type: mongoose.Schema.Types.Mixed, default: null },
  amount: { type: Number, required: true }, // rupees (not paise) — paise conversion happens only at the Razorpay API boundary
  merchantOrderId: { type: String, required: true, unique: true },
  razorpayOrderId: { type: String, default: null },
  status: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
  rawCallback: { type: mongoose.Schema.Types.Mixed, default: null }, // last webhook/status payload, for support/debugging
}, { timestamps: true });

paymentSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
