import { authenticate } from '@/middleware/auth';
import { withRateLimit } from '@/lib/rateLimit';
import dbConnect from '@/lib/mongodb';
import Payment from '@/models/Payment';
import Vehicle from '@/models/Vehicle';
import User from '@/models/User';
import { createRazorpayOrder } from '@/lib/razorpay';
import { SUBSCRIPTION_PLANS, PRIORITY_POST } from '@/lib/constants';
import { getEffectiveTier } from '@/lib/subscriptionTiers';

const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();

  // type: 'subscription' | 'priority_post' | 'listing_post'
  // For 'subscription', tier + billingCycle select the price (see
  // constants.js SUBSCRIPTION_PLANS and lib/subscriptionTiers.js for what
  // each tier grants) — 'trial' is never purchased here, see
  // /api/dealer/start-trial for that separate, free path.
  // For 'listing_post' (Phase D of the trust/verification overhaul —
  // posting WITH a ₹99 boost, chosen at posting time), `listingDraft`
  // carries the new listing's fields — see Payment model's comment on
  // why the Vehicle isn't created until payment actually succeeds.
  const { type, tier, billingCycle, listingId, listingDraft } = req.body;

  let amount;
  let notesLabel;

  if (type === 'subscription') {
    const tierPlans = SUBSCRIPTION_PLANS[tier];
    const plan = tierPlans?.[billingCycle];
    if (!plan) {
      return res.status(400).json({ error: 'Invalid tier/billingCycle combination' });
    }
    // Trust/verification overhaul, Phase B.1 — Pro/Pro Max are
    // dealer-only tiers (see subscriptionTiers.js: getEffectiveTier
    // returns NO_SUBSCRIPTION_TIER for any non-dealer), which makes this
    // "dealer-specific" in exactly the sense B.1 means: an account must
    // be an approved dealer before it can be charged for one. Same
    // reasoning, and the same gate, as /api/dealer/start-trial — a
    // dealer shouldn't be able to pay for Pro Max only to find out
    // afterward their account was never approved. Checked here, before
    // creating the Razorpay order, same as the listing_post branch below
    // already does for its own accountStatus check.
    if (req.user.role !== 'dealer') {
      return res.status(403).json({ error: 'Subscriptions are only available to dealer accounts.' });
    }
    if (req.user.accountStatus !== 'approved') {
      return res.status(403).json({ error: 'Your dealer account must be approved before subscribing.', accountStatus: req.user.accountStatus });
    }
    amount = plan.amount;
    notesLabel = `GariDekho ${plan.label} subscription`;
  } else if (type === 'priority_post') {
    amount = PRIORITY_POST.amount;
    notesLabel = 'GariDekho Bump to Top (7 days)';
  } else if (type === 'listing_post') {
    amount = PRIORITY_POST.amount; // same ₹99 price as boosting an existing listing after the fact
    notesLabel = 'GariDekho boosted listing post';
  } else {
    return res.status(400).json({ error: 'Invalid payment type' });
  }

  if (type === 'priority_post') {
    if (!listingId) return res.status(400).json({ error: 'listingId is required for priority_post' });
    const vehicle = await Vehicle.findById(listingId);
    if (!vehicle) return res.status(404).json({ error: 'Listing not found' });
    if (vehicle.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You can only boost your own listing' });
    }
  }

  if (type === 'listing_post') {
    if (!listingDraft || typeof listingDraft !== 'object') {
      return res.status(400).json({ error: 'listingDraft is required for listing_post' });
    }
    // Validate against the SAME rules the free-posting route enforces —
    // account approval, photo cap, listing cap — before ever charging
    // money. Nobody should pay ₹99 only to discover afterward that their
    // account wasn't approved or they were over their photo limit; that
    // must be caught here, not after settlePayment() tries to create the
    // Vehicle and fails.
    const user = await User.findById(req.user._id);
    if (user.accountStatus !== 'approved') {
      return res.status(403).json({ error: 'Your account must be approved before posting.', accountStatus: user.accountStatus });
    }
    const userTier = getEffectiveTier(user);
    const images = listingDraft.images;
    if (!images || images.length === 0 || images.length > userTier.maxPhotos) {
      return res.status(400).json({ error: `Max ${userTier.maxPhotos} photos allowed` });
    }
    if (user.activeListings >= userTier.maxListings) {
      return res.status(403).json({ error: `Listing limit of ${userTier.maxListings} reached${userTier.label ? ` (${userTier.label} plan)` : ''}` });
    }
    if (!listingDraft.location?.lat || !listingDraft.location?.lng) {
      return res.status(400).json({ error: 'Location is required' });
    }
  }

  const payment = await Payment.create({
    user: req.user._id,
    type,
    tier: type === 'subscription' ? tier : null,
    billingCycle: type === 'subscription' ? billingCycle : null,
    listing: type === 'priority_post' ? listingId : null,
    listingDraft: type === 'listing_post' ? listingDraft : null,
    amount,
    merchantOrderId: `gd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    status: 'pending',
  });

  try {
    const order = await createRazorpayOrder({
      merchantOrderId: payment.merchantOrderId,
      amountRupees: amount,
      notesLabel,
    });
    payment.razorpayOrderId = order.orderId;
    await payment.save();
    // The browser needs orderId + amount + currency + your public key ID to
    // open Checkout.js itself (see SubscribeButton.jsx / ListingDetail.jsx)
    // — there's no server-side redirect URL the way PhonePe had.
    return res.json({
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      paymentId: payment._id,
    });
  } catch (err) {
    console.error('Razorpay initiate failed:', err.message);
    payment.status = 'failed';
    await payment.save();
    return res.status(502).json({ error: 'Could not start payment right now. Please try again in a moment.' });
  }
};

export default authenticate(withRateLimit(handler, { keyPrefix: 'payment-initiate', max: 20, windowSeconds: 3600, message: 'Too many payment attempts — please wait a bit and try again.' }));
