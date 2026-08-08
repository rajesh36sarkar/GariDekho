import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import ServiceArea from '@/models/ServiceArea';
import { sendApiError } from '@/lib/apiError';

// "Which cities is the app live in" is genuinely cross-cutting — not
// listings/boosts (marketing) and not users/payments (accounts) — so both
// roles get access here rather than picking one arbitrarily; CEO always
// has it regardless, per authenticateAdminRole's rule.
const handler = async (req, res) => {
  await dbConnect();

  if (req.method === 'GET') {
    const areas = await ServiceArea.find().sort({ status: 1, name: 1 });
    return res.json({ areas });
  }

  if (req.method === 'POST') {
    const { name, district, lat, lng, radiusKm, status, notes } = req.body;
    if (!name || lat == null || lng == null) {
      return res.status(400).json({ error: 'name, lat, and lng are required.' });
    }
    const area = await ServiceArea.create({
      name,
      district: district || null,
      centerPoint: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
      radiusKm: radiusKm ? Number(radiusKm) : 20,
      status: status || 'comingSoon',
      notes: notes || '',
      launchedAt: status === 'active' ? new Date() : null,
    });
    return res.status(201).json({ area });
  }

  return res.status(405).end();
};

export default authenticateAdminRole(['marketing', 'accounts'])(async (req, res) => {
  try {
    return await handler(req, res);
  } catch (error) {
    return sendApiError(res, error, 'admin/service-areas');
  }
});
