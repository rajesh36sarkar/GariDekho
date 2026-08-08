import { authenticate } from '@/middleware/auth';
import User from '@/models/User';
import { sendApiError } from '@/lib/apiError';

// Only meaningful for dealer accounts — see models/User.js SECTION 2 for
// why shop location is kept separate from the owner's personal `location`.
// Individual users have nothing to send here; the dashboard only renders
// this form for role === 'dealer'.
const handler = async (req, res) => {
  if (req.method !== 'PUT') return res.status(405).end();
  if (req.user.role !== 'dealer') {
    return res.status(403).json({ error: 'Only dealer accounts have a shop profile.' });
  }

  const { name, address, district, lat, lng } = req.body;

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (name !== undefined) user.shop.name = name;
  if (address !== undefined) user.shop.address = address;
  if (district !== undefined) user.shop.district = district;
  if (lat != null && lng != null) {
    user.shop.location = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
  }
  await user.save();

  res.json({ shop: user.shop });
};

export default authenticate(async (req, res) => {
  try {
    return await handler(req, res);
  } catch (error) {
    return sendApiError(res, error, 'user/update-shop');
  }
});
