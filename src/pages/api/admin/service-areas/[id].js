import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import ServiceArea from '@/models/ServiceArea';
import { sendApiError } from '@/lib/apiError';

const handler = async (req, res) => {
  const { id } = req.query;
  await dbConnect();

  const area = await ServiceArea.findById(id);
  if (!area) return res.status(404).json({ error: 'Service area not found.' });

  if (req.method === 'PATCH') {
    const { name, district, lat, lng, radiusKm, status, notes } = req.body;
    if (name !== undefined) area.name = name;
    if (district !== undefined) area.district = district;
    if (lat != null && lng != null) {
      area.centerPoint = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
    }
    if (radiusKm !== undefined) area.radiusKm = Number(radiusKm);
    if (notes !== undefined) area.notes = notes;
    if (status !== undefined && status !== area.status) {
      area.status = status;
      // Track the first time a city actually goes live, separately from
      // whatever "coming soon"/"paused" toggling happens around it later.
      if (status === 'active' && !area.launchedAt) area.launchedAt = new Date();
    }
    await area.save();
    return res.json({ area });
  }

  if (req.method === 'DELETE') {
    await area.deleteOne();
    return res.json({ message: 'Deleted' });
  }

  return res.status(405).end();
};

export default authenticateAdminRole(['marketing', 'accounts'])(async (req, res) => {
  try {
    return await handler(req, res);
  } catch (error) {
    return sendApiError(res, error, 'admin/service-areas/[id]');
  }
});
