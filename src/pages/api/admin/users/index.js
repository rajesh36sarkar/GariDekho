import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import { escapeRegex } from '@/lib/regex';
import { sweepExpiredSubscriptions } from '@/lib/sweepExpiredSubscriptions';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  // Lazy expiry: flip any subscription whose expiresAt has passed from
  // 'active' to 'expired', instead of relying on a cron job to sweep
  // them — same pattern already used for Vehicle.isFeatured/priorityBoost
  // in listings/search.js. This matters here specifically because this
  // route is the admin panel's own source of truth for "is this dealer's
  // subscription active" (unlike gated dealer-feature routes, which
  // always resolve through getEffectiveTier() in
  // lib/subscriptionTiers.js and can never be fooled by a stale status
  // field) — without this sweep, an admin would see a dealer whose
  // subscription lapsed weeks ago still labeled "active". Extracted to
  // a shared helper so admin/stats.js's own subscription count can call
  // the same sweep — see that file and lib/sweepExpiredSubscriptions.js.
  await sweepExpiredSubscriptions();

  const { q = '', role = '', isAdmin = '', page = 1 } = req.query;
  const limit = 20;
  const skip = (parseInt(page) - 1) * limit;

  const query = {};
  if (role) query.role = role;
  if (isAdmin === 'true') query.isAdmin = true;
  if (q) {
    const safeQ = new RegExp(escapeRegex(q), 'i');
    query.$or = [
      { name: safeQ },
      { email: safeQ },
      { phoneNumber: safeQ },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(query).select('-__v').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(query),
  ]);

  res.json({ users, page: parseInt(page), pages: Math.ceil(total / limit), total });
};

export default authenticateAdminRole(['accounts'])(handler);
