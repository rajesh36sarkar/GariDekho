import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import { sendApiError } from '@/lib/apiError';

// PATCH /api/admin/account-approvals/[id]/dealer-verification
//   { outcome: 'passed'|'failed'|'unreachable', notes? }
//
// Records the outcome of a MANUAL WhatsApp video call your team makes
// to verify a dealer — there is no WhatsApp API being called here. This
// endpoint is the system of record for "did we call them, and what did
// we decide," separate from the approve/reject decision itself (see
// ../[id].js) — a dealer can be called and pass, but an admin might
// still hold off approving for some other reason, so these are
// deliberately two different actions rather than one combined step.
const handler = async (req, res) => {
  if (req.method !== 'PATCH') return res.status(405).end();
  await dbConnect();
  const { id } = req.query;
  const { outcome, notes } = req.body || {};

  if (!['passed', 'failed', 'unreachable'].includes(outcome)) {
    return res.status(400).json({ error: 'outcome must be "passed", "failed", or "unreachable"' });
  }

  try {
    const account = await User.findById(id);
    if (!account) return res.status(404).json({ error: 'Account not found' });
    if (account.role !== 'dealer') {
      return res.status(400).json({ error: 'Verification calls only apply to dealer accounts.' });
    }

    account.dealerVerification = {
      callOutcome: outcome,
      calledAt: new Date(),
      calledBy: req.user._id,
      notes: notes?.trim().slice(0, 500) || null,
    };
    await account.save();

    res.json({ dealerVerification: account.dealerVerification });
  } catch (err) {
    return sendApiError(res, err, 'admin/account-approvals/dealer-verification');
  }
};

export default authenticateAdminRole(['accounts'])(handler);
