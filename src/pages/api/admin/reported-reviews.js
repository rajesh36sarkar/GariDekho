import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import Rating from '@/models/Rating';

// GET  /api/admin/reported-reviews          — the moderation queue
// PATCH /api/admin/reported-reviews/[id]     — dismiss or delete (see that file)
//
// Deliberately separate from /api/admin/flagged-sellers, which is an
// automatic signal from a low rating AVERAGE across many ratings. This
// queue is the opposite kind of signal — a specific person flagging a
// specific review's CONTENT — so a seller with an excellent overall
// average can still have one fake review sitting in this queue. See
// Rating model's `reports` field comment.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const reviews = await Rating.find({ 'reports.0': { $exists: true }, reportDismissed: false })
    .populate('rater', 'name phoneNumber')
    .populate('ratee', 'name phoneNumber role')
    .populate('reports.reporter', 'name')
    .sort({ updatedAt: -1 })
    .limit(100);

  res.json({ reviews });
};

export default authenticateAdminRole(['accounts'])(handler);
