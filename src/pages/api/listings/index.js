import { authenticate } from '@/middleware/auth';
import { withRateLimit } from '@/lib/rateLimit';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import { getEffectiveTier } from '@/lib/subscriptionTiers';
import { createListingWithEffects } from '@/lib/createListing';
import { freePostsRemaining, consumeFreePost } from '@/lib/freePostAllowance';

const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();

  await dbConnect();
  const { vehicleType, brand, model, year, kmsDriven, price, description, images, location, district, visibility } = req.body;

  const user = await User.findById(req.user._id);

  // Account approval gate (trust/verification overhaul) — the most
  // fundamental check, so it runs before anything else (photo caps,
  // listing caps, duplicate detection). An account that hasn't been
  // through admin review yet — or was rejected — cannot post at all,
  // regardless of role or subscription tier. This mirrors exactly what
  // computeNeedsProfileCompletion + accountStatus enforce together: you
  // can't even REACH 'pending_review' without a complete profile and
  // verified phone (see update-profile.js), and you can't post without
  // then also being 'approved' by an admin on top of that.
  if (user.accountStatus !== 'approved') {
    const reason = user.accountStatus === 'incomplete'
      ? 'Please complete your profile and verify your phone number before posting.'
      : user.accountStatus === 'pending_review'
        ? 'Your account is awaiting admin approval before you can post.'
        : 'Your account was not approved for posting.'; // 'rejected'
    return res.status(403).json({ error: reason, accountStatus: user.accountStatus });
  }

  // Reads the actual effective tier (trial/pro/pro_max/none) rather than
  // a flat "is this a dealer with an active subscription" check — a
  // trial dealer's caps (30 listings / 10 photos) are lower than a paid
  // Pro's (see lib/subscriptionTiers.js TIERS), and this is the one
  // place that distinction needs to be enforced correctly.
  const tier = getEffectiveTier(user);
  if (!images || images.length === 0 || images.length > tier.maxPhotos) {
    return res.status(400).json({ error: `Max ${tier.maxPhotos} photos allowed` });
  }

  if (user.activeListings >= tier.maxListings) {
    return res.status(403).json({ error: `Listing limit of ${tier.maxListings} reached${tier.label ? ` (${tier.label} plan)` : ''}` });
  }

  const chosenVisibility = ['individual', 'dealer', 'both'].includes(visibility) ? visibility : 'both';

  // This route only ever creates FREE posts — a dealer posting (dealers
  // aren't subject to the free-post allowance at all, only individuals
  // are, per the product spec) or an individual who still has their one
  // free post this month. An individual choosing the ₹99 boosted option,
  // or one who's already used this month's free post, is routed to
  // /api/payments/razorpay/initiate-listing instead — that endpoint
  // creates the Vehicle only AFTER payment succeeds (see
  // lib/paymentEffects.js), never before, so there's never an unpaid
  // listing sitting in the database.
  if (user.role !== 'dealer') {
    if (freePostsRemaining(user) <= 0) {
      return res.status(402).json({
        error: 'You\u2019ve used your free listing for this month. Post with a ₹99 boost instead, or wait until next month.',
        freePostsRemaining: 0,
      });
    }
  }

  const vehicle = await createListingWithEffects({
    user,
    fields: { vehicleType, brand, model, year, kmsDriven, price, description, images, location, district },
    visibility: chosenVisibility,
    postType: 'free',
  });

  if (user.role !== 'dealer') {
    consumeFreePost(user);
    await user.save();
  }

  res.status(201).json(vehicle);
};

// Basic anti-spam: caps how many listings any one account can create per
// day, independent of (and much looser than) the free/dealer total-listing
// cap above — that cap is about how many can be *live at once*, this is
// about *rate*, e.g. a script trying to flood the feed.
export default authenticate(withRateLimit(handler, { keyPrefix: 'listing-create', max: 10, windowSeconds: 86400, message: 'Too many listings posted today — please try again tomorrow.' }));