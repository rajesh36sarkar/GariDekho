import jwt from 'jsonwebtoken';
import User from '@/models/User';
import dbConnect from '@/lib/mongodb';

export const authenticate = (handler) => async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    await dbConnect();
    req.user = await User.findById(decoded.id).select('-__v');
    if (!req.user) return res.status(401).json({ error: 'User not found' });
    if (req.user.isBanned) return res.status(403).json({ error: 'Account suspended' });
    return handler(req, res);
  } catch (error) {
    return res.status(401).json({ error: 'Authentication failed' });
  }
};