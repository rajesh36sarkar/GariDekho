import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Message from '@/models/Message';
import { sendApiError } from '@/lib/apiError';

// GET /api/messages/conversations
// Inbox list for the signed-in user — every distinct (buyer, vehicle)
// thread they're a participant in (as buyer OR dealer), each with its
// last message and unread count, most recently active first. Works for
// both sides: a buyer sees one row per dealer/vehicle they've messaged;
// a dealer sees one row per buyer who's messaged them, across all their
// listings.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  try {
    const isDealer = req.user.role === 'dealer';
    // Thread identity is (buyer, vehicle) — a dealer only has one thread
    // per buyer per vehicle even though they may have many buyers/many
    // listings, so grouping by that pair (not just buyer, and not just
    // vehicle) is what correctly separates "buyer A about vehicle X" from
    // "buyer A about vehicle Y".
    const matchStage = isDealer ? { dealer: req.user._id } : { buyer: req.user._id };

    const conversations = await Message.aggregate([
      { $match: matchStage },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: { buyer: '$buyer', vehicle: '$vehicle' },
          lastMessage: { $first: '$body' },
          lastMessageAt: { $first: '$createdAt' },
          lastSender: { $first: '$sender' },
          dealer: { $first: '$dealer' },
          unreadCount: {
            $sum: {
              // Unread FROM THIS USER'S perspective: sent by the other
              // party, not yet marked read.
              $cond: [{ $and: [{ $ne: ['$sender', req.user._id] }, { $eq: ['$readAt', null] }] }, 1, 0],
            },
          },
        },
      },
      { $sort: { lastMessageAt: -1 } },
      { $limit: 100 },
    ]);

    // Populate vehicle + the other-party user info in two batched
    // queries rather than N+1 populate calls, since this is a plain
    // aggregate (not a Mongoose query chain that supports .populate()).
    const Vehicle = (await import('@/models/Vehicle')).default;
    const User = (await import('@/models/User')).default;

    const vehicleIds = [...new Set(conversations.map((c) => String(c._id.vehicle)))];
    const otherPartyIds = [...new Set(conversations.map((c) => String(isDealer ? c._id.buyer : c.dealer)))];

    const [vehicles, otherParties] = await Promise.all([
      Vehicle.find({ _id: { $in: vehicleIds } }).select('brand model year price images status'),
      User.find({ _id: { $in: otherPartyIds } }).select('name phoneNumber'),
    ]);
    const vehicleMap = Object.fromEntries(vehicles.map((v) => [String(v._id), v]));
    const userMap = Object.fromEntries(otherParties.map((u) => [String(u._id), u]));

    const result = conversations.map((c) => ({
      buyerId: String(c._id.buyer),
      vehicleId: String(c._id.vehicle),
      vehicle: vehicleMap[String(c._id.vehicle)] || null,
      otherParty: userMap[String(isDealer ? c._id.buyer : c.dealer)] || null,
      lastMessage: c.lastMessage,
      lastMessageAt: c.lastMessageAt,
      unreadCount: c.unreadCount,
    }));

    res.json({ conversations: result });
  } catch (err) {
    return sendApiError(res, err, 'messages/conversations');
  }
};

export default authenticate(handler);
