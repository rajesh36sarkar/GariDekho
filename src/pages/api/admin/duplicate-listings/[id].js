import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';
import User from '@/models/User';

// PATCH /api/admin/duplicate-listings/[id]  { action: 'dismiss' | 'delete' }
//   dismiss — not actually a duplicate (e.g. seller genuinely relisted
//             after a price change); clears the flag so it drops out of
//             the queue without touching the listing itself
//   delete  — genuinely a duplicate; removes the FLAGGED listing (the
//             newer one, `id` in the URL) and decrements the seller's
//             activeListings count, matching how the seller's own
//             DELETE /api/listings/[id] already keeps that count in
//             sync — see that route for the same pattern
const handler = async (req, res) => {
  if (req.method !== 'PATCH') return res.status(405).end();
  await dbConnect();
  const { id } = req.query;
  const { action } = req.body || {};

  const vehicle = await Vehicle.findById(id);
  if (!vehicle) return res.status(404).json({ error: 'Listing not found' });

  if (action === 'dismiss') {
    vehicle.duplicateReviewed = true;
    await vehicle.save();
    return res.json({ dismissed: true });
  }

  if (action === 'delete') {
    // Only decrement if this listing was actually counted in
    // activeListings in the first place — a sold/inactive listing is
    // already excluded from that count (see the identical guard in the
    // seller's own DELETE /api/listings/[id]), so decrementing
    // unconditionally here would undercount the seller's real total.
    const wasActive = vehicle.status === 'active';
    await vehicle.deleteOne();
    if (wasActive) {
      await User.findByIdAndUpdate(vehicle.seller, { $inc: { activeListings: -1 } });
    }
    return res.json({ deleted: true });
  }

  return res.status(400).json({ error: 'action must be "dismiss" or "delete"' });
};

export default authenticateAdminRole(['accounts'])(handler);
