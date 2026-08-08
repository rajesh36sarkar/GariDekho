import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Message from '@/models/Message';
import { sendApiError } from '@/lib/apiError';

// GET /api/messages/thread?vehicleId=X[&buyerId=Y][&since=ISO_DATE]
// Fetches one (buyer, dealer, vehicle) thread — dealerId isn't a query
// param because it's implied: the caller must be EITHER the buyer or
// the dealer in the thread, checked below. buyerId defaults to the
// caller themselves (the common case: a buyer fetching their own
// thread); a dealer fetching a buyer's thread must pass buyerId
// explicitly, since a dealer has many buyers per vehicle.
//
// `since` is what makes polling efficient (see Message model's header
// comment on why this app polls rather than using WebSockets) — pass
// the createdAt of the last message you already have, and only newer
// messages come back, instead of re-fetching and re-rendering the whole
// thread every poll tick.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const { vehicleId, since } = req.query;
  const buyerId = req.query.buyerId || req.user._id.toString();
  if (!vehicleId) return res.status(400).json({ error: 'vehicleId is required' });

  try {
    const isCallerBuyer = buyerId === req.user._id.toString();
    const filter = { vehicle: vehicleId, buyer: buyerId };
    if (since) filter.createdAt = { $gt: new Date(since) };

    // Confirm participancy via a lightweight existing-message lookup
    // when there's no `since` cursor yet (i.e. this is the first load of
    // a thread) — after that, the client already knows it's a real
    // thread (it got a 200 the first time), so `since` polls skip this
    // extra query. A brand-new thread with zero messages yet legitimately
    // returns an empty list either way, so there's nothing to leak by
    // skipping the check on repeat polls.
    if (!isCallerBuyer) {
      filter.dealer = req.user._id;
      if (!since) {
        const anyMessage = await Message.findOne({ vehicle: vehicleId, buyer: buyerId, dealer: req.user._id }).select('_id');
        if (!anyMessage) return res.status(403).json({ error: 'Not your conversation' });
      }
    }

    const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(200);

    // Mark incoming messages (sent by the OTHER party) as read, now that
    // this caller has fetched them. Not awaited before responding — a
    // read receipt isn't something the caller needs to wait on — but
    // still fired with a .catch so a failure is logged rather than
    // silently swallowed; a missed read-receipt update is low-stakes
    // (unlike a missed notification), so this doesn't need the stricter
    // "always await on Vercel" treatment those get.
    Message.updateMany(
      { vehicle: vehicleId, buyer: buyerId, sender: { $ne: req.user._id }, readAt: null },
      { readAt: new Date() }
    ).catch((err) => console.error('mark-read failed', err.message));

    return res.json({ messages });
  } catch (err) {
    return sendApiError(res, err, 'messages/thread');
  }
};

export default authenticate(handler);
