import { authenticate } from '@/middleware/auth';
import User from '@/models/User';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  const user = await User.findById(req.user._id).select('-__v');
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({
    ...user.toObject(),
    needsProfileCompletion: computeNeedsProfileCompletion(user),
  });
};

export default authenticate(handler);