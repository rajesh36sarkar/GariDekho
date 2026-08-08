import { authenticate } from '@/middleware/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import dbConnect from '@/lib/mongodb';
import Rating from '@/models/Rating';
import { sendApiError } from '@/lib/apiError';

// POST /api/ratings/[id]/reply  { reply: string }
// Only the RATED seller (ratee) can reply to a review about them — never
// the reviewer, never anyone else. Re-submitting overwrites the existing
// reply rather than stacking a second one, same "one slot, latest wins"
// pattern the rating itself already uses (see Rating model comment).
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();
  const { id } = req.query;

  try {
    const rating = await Rating.findById(id);
    if (!rating) return res.status(404).json({ error: 'Review not found' });
    if (rating.ratee.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You can only reply to reviews about you' });
    }

    const { reply } = req.body || {};
    const trimmed = typeof reply === 'string' ? reply.trim() : '';
    if (!trimmed) return res.status(400).json({ error: 'reply text is required' });

    const { allowed } = await checkRateLimit(`rating-reply:${req.user._id}`, 30, 3600);
    if (!allowed) return res.status(429).json({ error: 'Too many replies submitted — please slow down.' });

    rating.sellerReply = trimmed.slice(0, 500);
    rating.sellerRepliedAt = new Date();
    await rating.save();

    res.json({ sellerReply: rating.sellerReply, sellerRepliedAt: rating.sellerRepliedAt });
  } catch (err) {
    return sendApiError(res, err, 'ratings/reply');
  }
};

export default authenticate(handler);
