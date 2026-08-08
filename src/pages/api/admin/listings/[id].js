import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';
import User from '@/models/User';
import cloudinary from '@/lib/cloudinary-server';

const handler = async (req, res) => {
  const { id } = req.query;
  await dbConnect();

  const vehicle = await Vehicle.findById(id);
  if (!vehicle) return res.status(404).json({ error: 'Listing not found' });

  if (req.method === 'PATCH') {
    const { action, days, status } = req.body;
    const wasActive = vehicle.status === 'active';

    switch (action) {
      case 'feature': {
        // Manual admin grant of the same boost a seller can otherwise buy
        // for ₹99/7 days (see /api/payments/razorpay/initiate). Sets both
        // the visible "★ Featured" badge (isFeatured) and the actual
        // ranking boost (priorityBoost) together — they're kept in sync
        // everywhere so a badge is never shown without the ranking effect
        // it implies, or vice versa.
        const boostDays = Number(days) || 7;
        const expiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000);
        vehicle.isFeatured = true;
        vehicle.featuredUntil = expiresAt;
        vehicle.priorityBoost = { active: true, expiresAt };
        break;
      }
      case 'unfeature':
        vehicle.isFeatured = false;
        vehicle.featuredUntil = null;
        vehicle.priorityBoost = { active: false, expiresAt: null };
        break;
      case 'set-status':
        if (!['active', 'sold', 'inactive'].includes(status)) {
          return res.status(400).json({ error: 'Invalid status' });
        }
        vehicle.status = status;
        break;
      default:
        return res.status(400).json({ error: 'Unknown action' });
    }

    await vehicle.save();

    // activeListings is what the free/dealer listing cap is checked
    // against (see /api/listings/index.js). It only used to move on
    // create/delete, so marking a listing 'sold' or 'inactive' left it
    // permanently counted against the seller's cap — and since the public
    // search only returns status:'active' listings, the seller couldn't
    // even see it in their dashboard to delete it and free the slot.
    const isNowActive = vehicle.status === 'active';
    if (wasActive && !isNowActive) {
      await User.findByIdAndUpdate(vehicle.seller, { $inc: { activeListings: -1 } });
    } else if (!wasActive && isNowActive) {
      await User.findByIdAndUpdate(vehicle.seller, { $inc: { activeListings: 1 } });
    }

    return res.json({ vehicle });
  }

  if (req.method === 'DELETE') {
    for (const img of vehicle.images) {
      if (img.publicId) {
        try { await cloudinary.uploader.destroy(img.publicId); } catch (e) { /* best-effort cleanup */ }
      }
    }
    // Only decrement if this listing was actually counted as active — same
    // reasoning as the set-status branch above. A sold/inactive listing
    // was already excluded from activeListings, so decrementing
    // unconditionally here would undercount the seller's real total.
    const wasActive = vehicle.status === 'active';
    await vehicle.deleteOne();
    if (wasActive) {
      await User.findByIdAndUpdate(vehicle.seller, { $inc: { activeListings: -1 } });
    }
    return res.json({ message: 'Deleted' });
  }

  res.status(405).end();
};

export default authenticateAdminRole(['marketing'])(handler);
