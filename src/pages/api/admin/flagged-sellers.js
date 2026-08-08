import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';

// Sellers whose rating average dropped below the threshold (see
// lib/ranking.js RATING_FLAG_THRESHOLD) — the queue the brief describes as
// "I will contact them to improve their rating, otherwise I block them."
// This endpoint only surfaces the queue; the actual contact happens outside
// the app (call/WhatsApp), and blocking reuses the existing ban action at
// PATCH /api/admin/users/[id].
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const sellers = await User.find({ isFlaggedForRating: true, isBanned: false })
    .select('name email phoneNumber role ratingSummary createdAt')
    .sort({ 'ratingSummary.average': 1 });

  res.json({ sellers });
};

export default authenticateAdminRole(['accounts'])(handler);
