import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';

// Listings flagged as a likely same-seller repost (see
// lib/duplicateDetection.js — same brand/model/year, price within 3%,
// both still active). Same shape as /api/admin/flagged-sellers: this
// endpoint only surfaces the queue, action happens via PATCH on
// /api/admin/duplicate-listings/[id].
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const listings = await Vehicle.find({ possibleDuplicateOf: { $ne: null }, duplicateReviewed: false })
    .populate('seller', 'name phoneNumber role')
    .populate('possibleDuplicateOf', 'brand model year price images status createdAt')
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({ listings });
};

export default authenticateAdminRole(['accounts'])(handler);
