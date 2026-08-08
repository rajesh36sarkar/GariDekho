import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Message from '@/models/Message';

// GET /api/messages/unread-count — a single number, for the mobile
// bottom-nav badge (see BottomNav.jsx) and anywhere else that needs a
// cheap "do I have unread messages" check without pulling the full
// conversation list /api/messages/conversations returns. Kept as its
// own tiny endpoint rather than folding into that one, since this gets
// polled far more often (every nav render) than a full inbox fetch
// should be.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const isDealer = req.user.role === 'dealer';
  const filter = isDealer
    ? { dealer: req.user._id, sender: { $ne: req.user._id }, readAt: null }
    : { buyer: req.user._id, sender: { $ne: req.user._id }, readAt: null };

  const count = await Message.countDocuments(filter);
  res.json({ count });
};

export default authenticate(handler);
