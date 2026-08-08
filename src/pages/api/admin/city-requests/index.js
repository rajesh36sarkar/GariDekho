import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import CityRequest from '@/models/CityRequest';
import { sendApiError } from '@/lib/apiError';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const { status } = req.query;
  const query = status ? { status } : {};
  const requests = await CityRequest.find(query).sort({ createdAt: -1 });

  // Grouped-by-city counts alongside the raw list — this is the actual
  // "where do we expand next" signal the roadmap calls out, computed here
  // so the admin page doesn't need to re-derive it from the raw list.
  const byCity = {};
  for (const r of requests) {
    const key = r.requestedCity.trim();
    byCity[key] = (byCity[key] || 0) + 1;
  }
  const cityCounts = Object.entries(byCity)
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count);

  return res.json({ requests, cityCounts });
};

export default authenticateAdminRole(['marketing', 'accounts'])(async (req, res) => {
  try {
    return await handler(req, res);
  } catch (error) {
    return sendApiError(res, error, 'admin/city-requests');
  }
});
