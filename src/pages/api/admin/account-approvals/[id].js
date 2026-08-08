import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import { sendApiError } from '@/lib/apiError';

// PATCH /api/admin/account-approvals/[id]  { decision: 'approve'|'reject', note? }
//
// Approving a DEALER additionally requires the WhatsApp verification
// call to have already passed (see dealer-verification.js — that's a
// separate action, since the call happens independently of whenever an
// admin gets around to clicking approve). An individual has no such
// requirement — their approval only depends on profile completion,
// which accountStatus already reaching 'pending_review' guarantees.
const handler = async (req, res) => {
  if (req.method !== 'PATCH') return res.status(405).end();
  await dbConnect();
  const { id } = req.query;
  const { decision, note } = req.body || {};

  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ error: 'decision must be "approve" or "reject"' });
  }

  try {
    const account = await User.findById(id);
    if (!account) return res.status(404).json({ error: 'Account not found' });

    if (decision === 'approve') {
      if (account.role === 'dealer' && account.dealerVerification?.callOutcome !== 'passed') {
        return res.status(400).json({
          error: 'This dealer has not passed the WhatsApp verification call yet — record that first.',
        });
      }
      account.accountStatus = 'approved';
      if (!account.isIdentityVerified) account.isIdentityVerified = true; // see model comment: sticky once true, and this is the one moment it should flip on
    } else {
      account.accountStatus = 'rejected';
    }

    account.accountStatusNote = note?.trim().slice(0, 500) || null;
    account.accountReviewedAt = new Date();
    account.accountReviewedBy = req.user._id;
    await account.save();

    res.json({
      accountStatus: account.accountStatus,
      isIdentityVerified: account.isIdentityVerified,
    });
  } catch (err) {
    return sendApiError(res, err, 'admin/account-approvals/decide');
  }
};

export default authenticateAdminRole(['accounts'])(handler);
