import { authenticateAdmin } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import Vehicle from '@/models/Vehicle';
import Payment from '@/models/Payment';
import ChatLog from '@/models/ChatLog';
import { sweepExpiredSubscriptions } from '@/lib/sweepExpiredSubscriptions';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  // Found missing during a full codebase re-audit: this route's
  // activeDealerSubs count reads subscription.status directly, same as
  // admin/users/index.js does — without this same sweep, it could report
  // a stale, inflated number for a dealer whose subscription actually
  // lapsed but whose stored status hadn't been flipped yet (nothing else
  // triggers that flip on its own). See lib/sweepExpiredSubscriptions.js.
  await sweepExpiredSubscriptions();

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    individuals,
    dealers,
    activeDealerSubs,
    newUsersThisWeek,
    bannedUsers,
    flaggedSellers,
    totalListings,
    activeListings,
    featuredListings,
    soldListings,
    activeBoosts,
    revenueAgg,
    pendingPayments,
    chatVolume30d,
  ] = await Promise.all([
    User.countDocuments({ role: { $in: ['individual', 'dealer'] } }),
    User.countDocuments({ role: 'individual' }),
    User.countDocuments({ role: 'dealer' }),
    User.countDocuments({ role: 'dealer', 'subscription.status': 'active' }),
    User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
    User.countDocuments({ isBanned: true }),
    User.countDocuments({ isFlaggedForRating: true, isBanned: false }),
    Vehicle.countDocuments({}),
    Vehicle.countDocuments({ status: 'active' }),
    Vehicle.countDocuments({ isFeatured: true }),
    Vehicle.countDocuments({ status: 'sold' }),
    Vehicle.countDocuments({ 'priorityBoost.active': true, 'priorityBoost.expiresAt': { $gt: new Date() } }),
    Payment.aggregate([
      { $match: { status: 'success', createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Payment.countDocuments({ status: 'pending' }),
    ChatLog.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
  ]);

  res.json({
    users: { total: totalUsers, individuals, dealers, activeDealerSubs, newThisWeek: newUsersThisWeek, banned: bannedUsers, flaggedForRating: flaggedSellers },
    listings: { total: totalListings, active: activeListings, featured: featuredListings, sold: soldListings, activePriorityBoosts: activeBoosts },
    revenue: { last30DaysRupees: revenueAgg[0]?.total || 0, last30DaysCount: revenueAgg[0]?.count || 0, pendingPayments },
    ai: { chatsLast30Days: chatVolume30d },
  });
};

export default authenticateAdmin(handler);
