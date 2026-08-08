import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';

// GET /api/admin/account-approvals?status=pending_review
// The review queue for the trust/verification overhaul — every account
// waiting on (or already decided for) approval before it can post. See
// User model's accountStatus field comment for the state machine.
// Defaults to 'pending_review' (the actual queue an admin works from);
// other statuses are viewable via the query param for history/audit.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const status = ['incomplete', 'pending_review', 'approved', 'rejected'].includes(req.query.status)
    ? req.query.status
    : 'pending_review';

  const accounts = await User.find({ accountStatus: status })
    .select('name email phoneNumber role age gender district isVerified accountStatus accountStatusNote accountReviewedAt dealerVerification isIdentityVerified createdAt')
    .sort({ createdAt: 1 }) // oldest-waiting-first — fairest order for a review queue
    .limit(200);

  res.json({ accounts });
};

export default authenticateAdminRole(['accounts'])(handler);
