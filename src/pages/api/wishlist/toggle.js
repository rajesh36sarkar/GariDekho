import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Wishlist from '@/models/Wishlist';
import Vehicle from '@/models/Vehicle';
import User from '@/models/User';
import { sendApiError } from '@/lib/apiError';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

// POST /api/wishlist/toggle  { type: 'vehicle'|'dealer', id: '<vehicleId or dealerId>' }
// Idempotent toggle: saves it if not already saved, removes it if it is.
// Returns { saved: true|false } so the client can update its button state
// directly from the response rather than re-fetching the whole list.
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();

  // Trust/verification overhaul, Phase A.2 — "saving" is one of the three
  // actions (post/save/contact) that must wait on a complete profile +
  // verified phone, enforced server-side and not just via the frontend
  // redirect. Deliberately the profile-completion check, NOT the
  // accountStatus==='approved' admin-review gate that POST /api/listings
  // uses — saving a listing doesn't need admin approval, only a finished
  // profile (see Phase B.1's own note that browsing/saving/messaging
  // aren't approval-gated, only posting is).
  if (computeNeedsProfileCompletion(req.user)) {
    return res.status(403).json({ error: 'Please complete your profile and verify your phone number first.', needsProfileCompletion: true });
  }

  const { type, id } = req.body || {};
  if (!['vehicle', 'dealer'].includes(type) || !id) {
    return res.status(400).json({ error: 'type must be "vehicle" or "dealer", and id is required' });
  }

  try {
    // Confirm the target actually exists before saving a reference to it —
    // otherwise a bad id would silently create an orphaned wishlist entry
    // that later renders as a blank card. A malformed (non-ObjectId) id
    // throws a Mongoose CastError here, which sendApiError below reports
    // as a clean 400 rather than an unhandled 500.
    if (type === 'vehicle') {
      const exists = await Vehicle.exists({ _id: id });
      if (!exists) return res.status(404).json({ error: 'Vehicle not found' });
    } else {
      const exists = await User.exists({ _id: id, role: 'dealer' });
      if (!exists) return res.status(404).json({ error: 'Dealer not found' });
    }

    const filter = { user: req.user._id, [type]: id };
    const existing = await Wishlist.findOne(filter);

    if (existing) {
      await Wishlist.deleteOne({ _id: existing._id });
      return res.json({ saved: false });
    }

    await Wishlist.create(filter);
    return res.json({ saved: true });
  } catch (err) {
    // Duplicate-key (E11000) lands here on a double-click / two-tab race —
    // classifyApiError reports that as 409, but the item is in fact saved
    // either way, so treat it as success rather than surfacing a conflict
    // the client has no useful way to act on.
    if (err.code === 11000) return res.json({ saved: true });
    return sendApiError(res, err, 'wishlist/toggle');
  }
};

export default authenticate(handler);
