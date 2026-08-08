import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import { freePostsRemaining } from '@/lib/freePostAllowance';
import { getEffectiveTier } from '@/lib/subscriptionTiers';

// GET /api/listings/posting-status
// Tells the posting form exactly what the seller can do right now —
// computed fresh from the database rather than trusted from a
// potentially-stale client-side user object (the free-post count
// changes with usage, so the three different login-response builders
// in this app each carrying their own copy would be exactly the kind
// of drift-prone duplication this codebase has specifically avoided
// elsewhere — see lib/subscriptionTiers.js's own header comment for the
// same reasoning applied to tier gating).
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const user = req.user;
  const isDealer = user.role === 'dealer';
  const tier = getEffectiveTier(user);

  res.json({
    accountStatus: user.accountStatus,
    isDealer,
    maxPhotos: tier.maxPhotos,
    maxListings: tier.maxListings,
    activeListings: user.activeListings,
    // Only meaningful for individuals — a dealer's posting is governed
    // by their subscription tier, not this allowance.
    freePostsRemaining: isDealer ? null : freePostsRemaining(user),
  });
};

export default authenticate(handler);
