import { authenticate } from '@/middleware/auth';
import User from '@/models/User';
import jwt from 'jsonwebtoken';
import { sendApiError } from '@/lib/apiError';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { role } = req.body;
  if (!['individual', 'dealer'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role !== 'pending') return res.status(400).json({ error: 'Role already set' });

    user.role = role;
    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.json({
      token,
      user: {
        _id: user._id,
        role: user.role,
        name: user.name,
        email: user.email,
        subscription: user.subscription,
        needsProfileCompletion: computeNeedsProfileCompletion(user),
        preferences: user.preferences,
      }
    });
  } catch (error) {
    return sendApiError(res, error, 'auth/set-role');
  }
};

export default authenticate(handler);