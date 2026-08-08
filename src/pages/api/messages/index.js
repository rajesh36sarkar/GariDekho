import { authenticate } from '@/middleware/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import dbConnect from '@/lib/mongodb';
import Message from '@/models/Message';
import Vehicle from '@/models/Vehicle';
import { ensureLead } from '@/lib/ensureLead';
import { notifyUser } from '@/lib/notifications';
import { sendApiError } from '@/lib/apiError';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

// POST /api/messages  { vehicleId, body }
// Sends a chat message about a DEALER's listing — works both directions
// (a buyer starting a thread, or the dealer replying), determined by
// whether req.user is the vehicle's seller or not. Dealer-only, same
// reasoning as Lead/leads (Phase 1.4): an individual seller's listing
// has no chat thread, Call/WhatsApp already cover that.
//
// Sending a message also touches the associated Lead the exact same way
// a Call/WhatsApp tap does (see lib/ensureLead.js) — chat is a contact
// method, not a separate parallel system, so a dealer's CRM sees one
// unified picture of "this buyer reached out" regardless of channel.
// Only the BUYER's first message creates/touches the lead — a dealer
// replying to their own inbox obviously shouldn't create a lead for
// themselves.
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();

  // Trust/verification overhaul, Phase A.2 — "contacting a seller" is
  // exactly the case named in the roadmap, and this is a real write path
  // (creates a Message, touches a Lead, sends a notification) that had no
  // server-side gate at all before this fix — only a frontend redirect
  // that a direct API call could bypass entirely. Profile-completion, not
  // admin-approval: a buyer with a finished profile can message a dealer
  // right away, same as Phase B.1 intends (only posting waits on admin
  // review).
  if (computeNeedsProfileCompletion(req.user)) {
    return res.status(403).json({ error: 'Please complete your profile and verify your phone number first.', needsProfileCompletion: true });
  }

  const { vehicleId, body } = req.body || {};
  const trimmedBody = typeof body === 'string' ? body.trim() : '';
  if (!vehicleId || !trimmedBody) {
    return res.status(400).json({ error: 'vehicleId and a non-empty body are required' });
  }
  if (trimmedBody.length > 2000) {
    return res.status(400).json({ error: 'Message is too long (max 2000 characters)' });
  }

  try {
    const vehicle = await Vehicle.findById(vehicleId).populate('seller', 'role name');
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    if (vehicle.seller?.role !== 'dealer') {
      return res.status(400).json({ error: 'Chat is only available on dealer listings.' });
    }

    const dealerId = vehicle.seller._id;
    const isDealer = dealerId.toString() === req.user._id.toString();
    // The other party in this thread — whichever of buyer/dealer the
    // sender ISN'T. A dealer can only ever be replying to an existing
    // thread (there's no "start a thread with a specific buyer" flow),
    // so buyerId must come from the conversationId the client is
    // replying within, not be inferable from vehicle+sender alone.
    const buyerId = isDealer ? req.body.buyerId : req.user._id;
    if (!buyerId) {
      return res.status(400).json({ error: 'buyerId is required when replying as the dealer' });
    }
    if (!isDealer && dealerId.toString() === req.user._id.toString()) {
      // Unreachable given the isDealer branch above, kept only as an
      // explicit guard in case that logic changes later — a dealer must
      // never be able to message themselves as if they were a buyer.
      return res.status(400).json({ error: 'You cannot message your own listing.' });
    }

    const { allowed } = await checkRateLimit(`message-send:${req.user._id}`, 60, 3600);
    if (!allowed) return res.status(429).json({ error: 'Too many messages sent — please slow down.' });

    const message = await Message.create({
      buyer: buyerId,
      dealer: dealerId,
      vehicle: vehicle._id,
      sender: req.user._id,
      body: trimmedBody,
    });

    if (!isDealer) {
      // Only the buyer's message touches the Lead — see file header.
      await ensureLead({ dealerId, buyer: req.user, vehicleId: vehicle._id, contactMethod: 'chat' });
    }

    // Notify the OTHER party, not the sender. Awaited for the same
    // Vercel-serverless-safety reasoning as every other notifyUser()
    // call site in this app (see paymentEffects.js, savedSearchMatch.js)
    // — never throws, so a notification hiccup can't fail the send.
    const recipientId = isDealer ? buyerId : dealerId;
    const senderLabel = isDealer ? (vehicle.seller.name || 'The dealer') : (req.user.name || 'A buyer');
    await notifyUser(recipientId, {
      title: `New message from ${senderLabel}`,
      body: trimmedBody.length > 100 ? `${trimmedBody.slice(0, 100)}…` : trimmedBody,
      data: { type: 'chat_message', vehicleId: String(vehicle._id), dealerId: String(dealerId), buyerId: String(buyerId) },
    });

    return res.status(201).json({ message });
  } catch (err) {
    return sendApiError(res, err, 'messages/send');
  }
};

export default authenticate(handler);
