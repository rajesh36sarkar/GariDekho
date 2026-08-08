import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Lead from '@/models/Lead';
import { sendApiError } from '@/lib/apiError';

const VALID_STATUSES = ['new', 'contacted', 'negotiating', 'won', 'lost'];

// PATCH /api/leads/[id]  { status?, notes? }
// Dealer-only — updates their own lead's CRM status/notes. A buyer has
// no reason to ever call this; there's no buyer-facing view of lead
// status at all right now (their existing "My Chats"/contact history
// isn't this feature).
const handler = async (req, res) => {
  if (req.method !== 'PATCH') return res.status(405).end();
  await dbConnect();
  const { id } = req.query;

  try {
    const lead = await Lead.findById(id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    if (lead.dealer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not your lead' });
    }

    const { status, notes } = req.body || {};
    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
      }
      lead.status = status;
    }
    if (notes !== undefined) {
      lead.notes = String(notes).slice(0, 2000); // generous cap — this is CRM notes, not a chat transcript
    }
    await lead.save();
    return res.json({ lead });
  } catch (err) {
    return sendApiError(res, err, 'leads/update');
  }
};

export default authenticate(handler);
