import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';
import User from '@/models/User';
import cloudinary from '@/lib/cloudinary-server';
import jwt from 'jsonwebtoken';
import { logEvent } from '@/lib/eventLog';

export default async function handler(req, res) {
  const { id } = req.query;
  await dbConnect();

  if (req.method === 'GET') {
    const vehicle = await Vehicle.findById(id).populate('seller', 'phoneNumber role subscription.status name ratingSummary isIdentityVerified profilePicture');
    if (!vehicle) return res.status(404).json({ error: 'Not found' });

    // Best-effort optional auth, same pattern as listings/search.js — this
    // route has no `authenticate()` wrapper (it's public: anyone can view
    // a listing), so a valid token is a bonus signal, not a requirement.
    // Used here only to exclude the seller viewing their own listing from
    // their own view count — a dealer checking their own ad shouldn't
    // inflate the "buyer interest" number they see in their analytics.
    const authHeader = req.headers.authorization;
    let viewerId = null;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        viewerId = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET).id;
      } catch {
        /* treat as anonymous */
      }
    }
    if (viewerId !== vehicle.seller._id.toString()) {
      // Not awaited — a view count update should never add latency to
      // the page load it's measuring, and losing an occasional increment
      // to a race/restart is an acceptable tradeoff for a rough counter
      // (see the model comment on viewCount for why precision isn't the
      // goal here). Uses $inc directly rather than vehicle.save() so it
      // can't clobber a concurrent update to some other field on this
      // same document.
      Vehicle.updateOne({ _id: vehicle._id }, { $inc: { viewCount: 1 } }).catch((err) => {
        console.error('viewCount increment failed', err.message);
      });
      // Also log a proper timestamped view event (see models/Event.js) —
      // this is what closes the "views over time" gap Phase 2.1's
      // analytics honestly flagged as not buildable from viewCount alone
      // (a running total has no history), and is raw input for Phase 3's
      // personalized-feed/matching work later.
      logEvent({ type: 'view', userId: viewerId, vehicleId: vehicle._id });
    }

    return res.json(vehicle);
  }

  if (req.method === 'DELETE') {
    // Authentication
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).end();
    const token = authHeader.split(' ')[1];
    let userId;
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      userId = decoded.id;
    } catch {
      return res.status(401).end();
    }

    // Mirrors the isBanned check that the shared `authenticate` middleware
    // does for every other route — this handler predates that middleware
    // and rolled its own JWT check, which had silently dropped it.
    const requester = await User.findById(userId);
    if (!requester) return res.status(401).end();
    if (requester.isBanned) return res.status(403).json({ error: 'Account suspended' });

    const vehicle = await Vehicle.findById(id);
    if (!vehicle) return res.status(404).json({ error: 'Not found' });
    if (vehicle.seller.toString() !== userId) return res.status(403).json({ error: 'Unauthorized' });

    // Delete images from Cloudinary
    for (const img of vehicle.images) {
      if (img.publicId) await cloudinary.uploader.destroy(img.publicId);
    }
    const wasActive = vehicle.status === 'active';
    await vehicle.deleteOne();

    // Only decrement if this listing was actually counted as active —
    // a sold/inactive listing was already excluded from activeListings
    // (see /api/admin/listings/[id].js), so decrementing unconditionally
    // here would undercount the seller's real active-listing total.
    if (wasActive) {
      await User.findByIdAndUpdate(userId, { $inc: { activeListings: -1 } });
    }
    return res.json({ message: 'Deleted' });
  }

  res.status(405).end();
}