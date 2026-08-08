import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import { isTrialEligible, TRIAL_DAYS } from '@/lib/subscriptionTiers';
import { sendApiError } from '@/lib/apiError';

// POST /api/dealer/start-trial — activates the one-time 90-day free
// trial for a verified dealer account. Free, so unlike subscription
// upgrades this never touches Payment/Razorpay at all.
//
// "New verified dealers only" (per the product brief) is enforced two
// ways: role must already be 'dealer' (set during onboarding/role
// selection, not by this route), and trialStartedAt must never have been
// set before — see isTrialEligible(). Trust/verification overhaul,
// Phase B.1: "anything dealer-specific" also checks accountStatus ===
// 'approved' — this route predates that overhaul and, until this fix,
// still only checked role === 'dealer', so an account that had merely
// picked "dealer" during onboarding but never passed admin review (or
// the WhatsApp verification call) could activate the free trial before
// ever being confirmed as a real dealer. Fixed to match the same gate
// POST /api/listings and the listing_post payment path already enforce.
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();

  if (req.user.role !== 'dealer') {
    return res.status(403).json({ error: 'Only dealer accounts can start a trial.' });
  }
  if (req.user.accountStatus !== 'approved') {
    return res.status(403).json({ error: 'Your dealer account must be approved before starting a trial.', accountStatus: req.user.accountStatus });
  }
  if (!isTrialEligible(req.user)) {
    return res.status(400).json({ error: 'This account has already used its free trial.' });
  }

  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

    req.user.subscription.tier = 'trial';
    req.user.subscription.billingCycle = null; // trial has no billing cycle — it isn't purchased
    req.user.subscription.status = 'active';
    req.user.subscription.expiresAt = expiresAt;
    req.user.subscription.trialStartedAt = now;
    await req.user.save();

    res.json({ subscription: req.user.subscription });
  } catch (err) {
    return sendApiError(res, err, 'dealer/start-trial');
  }
};

export default authenticate(handler);
