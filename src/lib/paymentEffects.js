import Payment from '@/models/Payment';
import User from '@/models/User';
import Vehicle from '@/models/Vehicle';
import { SUBSCRIPTION_PLANS, PRIORITY_POST } from '@/lib/constants';
import { notifyUser } from '@/lib/notifications';
import { createListingWithEffects } from '@/lib/createListing';

/**
 * Marks a Payment's real-world outcome and, if it just succeeded, grants
 * whatever it paid for. Idempotent: uses an atomic findOneAndUpdate guarded
 * on `status: 'pending'`, so if the client-side verify call, the webhook,
 * AND the status-poll all race to confirm the same payment, only the first
 * one actually applies the effect — the rest see `matchedCount === 0` and
 * do nothing further. This matters because all three paths call this
 * independently by design (never trust a client payload or a webhook alone
 * without verifying its signature first — see lib/razorpay.js).
 */
export async function settlePayment(merchantOrderId, gatewayState, rawPayload = null) {
  const nextStatus = gatewayState === 'COMPLETED' ? 'success' : gatewayState === 'FAILED' ? 'failed' : 'pending';
  if (nextStatus === 'pending') return null; // nothing to do yet

  const payment = await Payment.findOneAndUpdate(
    { merchantOrderId, status: 'pending' },
    { status: nextStatus, rawCallback: rawPayload },
    { new: true }
  );
  if (!payment) return null; // already settled by the other path, or unknown order — no-op

  if (nextStatus === 'success') {
    await grantPurchasedEffect(payment);
  }
  return payment;
}

async function grantPurchasedEffect(payment) {
  if (payment.type === 'listing_post') {
    // The Vehicle didn't exist until this exact moment — see Payment
    // model's listingDraft comment. Loads the seller fresh rather than
    // trusting anything cached, since real time may have passed between
    // initiating this payment and it actually settling (Razorpay
    // checkout, a webhook retry, etc.) — activeListings/role could have
    // changed in the meantime.
    const user = await User.findById(payment.user);
    if (!user) {
      console.error('grantPurchasedEffect: listing_post payment settled for a user that no longer exists', payment._id);
      return;
    }
    const vehicle = await createListingWithEffects({
      user,
      fields: payment.listingDraft,
      visibility: payment.listingDraft?.visibility || 'both',
      postType: 'boosted',
    });
    // Stamp the created vehicle back onto the payment doc — this is the
    // ONE place a listing_post payment ever learns which Vehicle it
    // resulted in (Payment.listing was null when this was created; only
    // listingDraft existed, since the Vehicle didn't exist yet — see
    // that field's model comment). Needed so
    // /api/payments/razorpay/status/[paymentId].js can hand the
    // frontend a real link to "your new listing" instead of a generic
    // "your purchase is active" dead end.
    payment.listing = vehicle._id;
    await payment.save();
    await notifyUser(payment.user, {
      title: 'Your boosted listing is live! 🚀',
      body: `${payment.listingDraft?.brand || 'Your listing'} is posted and boosted for ${PRIORITY_POST.days} days.`,
      data: { type: 'listing_posted', vehicleId: String(vehicle._id) },
    });
    return;
  }

  if (payment.type === 'priority_post') {
    const expiresAt = new Date(Date.now() + PRIORITY_POST.days * 24 * 60 * 60 * 1000);
    await Vehicle.findByIdAndUpdate(payment.listing, {
      priorityBoost: { active: true, expiresAt },
      // Same "★ Featured" badge a manual admin grant uses (see
      // /api/admin/listings/[id].js) — kept in sync so the UI treatment is
      // identical whether the boost was paid for or granted by an admin.
      isFeatured: true,
      featuredUntil: expiresAt,
    });
    await notifyUser(payment.user, {
      title: 'Your listing is now boosted! 🚀',
      body: `Bump to Top is active for ${PRIORITY_POST.days} days — your ad will show first to nearby buyers.`,
    });
    return;
  }

  // subscription — grants the specific tier + billing cycle purchased
  // (see lib/subscriptionTiers.js for what each tier actually unlocks).
  const plan = SUBSCRIPTION_PLANS[payment.tier]?.[payment.billingCycle];
  if (!plan) {
    // Shouldn't happen — initiate.js validates this combination before
    // ever creating the Payment doc — but fail loudly rather than
    // silently granting nothing if it somehow does.
    console.error('grantPurchasedEffect: unknown tier/billingCycle on payment', payment._id);
    return;
  }

  // Extend from the LATER of "now" or the dealer's current expiresAt —
  // not always from "now". A Pro dealer upgrading to Pro Max (or anyone
  // renewing early, before their current period actually ends) must not
  // lose whatever time was already paid for and still remaining; always
  // resetting from Date.now() would silently discard it. Only the
  // remaining time on an ACTIVE subscription counts toward this — an
  // expired/cancelled one contributes nothing, so buying after a lapse
  // correctly starts fresh from now.
  const currentUser = await User.findById(payment.user).select('subscription');
  const currentExpiry = currentUser?.subscription?.status === 'active' ? currentUser.subscription.expiresAt : null;
  const extendFrom = currentExpiry && new Date(currentExpiry) > new Date() ? new Date(currentExpiry) : new Date();
  const expiresAt = new Date(extendFrom.getTime() + plan.days * 24 * 60 * 60 * 1000);

  // Dot-notation on individual subscription.* fields, NOT a plain nested
  // `{ subscription: {...} }` object — passing the whole subdocument as a
  // value replaces it entirely (Mongoose wraps top-level keys in $set
  // automatically, but $set on `subscription` itself still overwrites the
  // full subdocument), which would silently wipe trialStartedAt on every
  // upgrade/renewal. Dot-notation updates only the fields actually
  // listed, so a trial dealer's trialStartedAt survives their upgrade to
  // a paid tier (see isTrialEligible in subscriptionTiers.js, which
  // depends on that field never getting cleared).
  await User.findByIdAndUpdate(payment.user, {
    role: 'dealer',
    'subscription.tier': payment.tier,
    'subscription.billingCycle': payment.billingCycle,
    'subscription.status': 'active',
    'subscription.expiresAt': expiresAt,
  });
  await notifyUser(payment.user, {
    title: 'Subscription activated ✅',
    body: `Your ${plan.label} subscription is active until ${expiresAt.toLocaleDateString('en-IN')}.`,
  });
}
