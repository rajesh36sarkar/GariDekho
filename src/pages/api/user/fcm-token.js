import { authenticate } from '@/middleware/auth';
import User from '@/models/User';

const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'token is required' });

  // addToSet avoids storing the same token twice if the browser hands us
  // one we already have (it re-sends the same token often).
  await User.findByIdAndUpdate(req.user._id, { $addToSet: { fcmTokens: token } });
  res.json({ ok: true });
};

export default authenticate(handler);
