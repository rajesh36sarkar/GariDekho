import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';
import { escapeRegex } from '@/lib/regex';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const { q = '', status = '', featured = '', page = 1 } = req.query;
  const limit = 20;
  const skip = (parseInt(page) - 1) * limit;

  const query = {};
  if (status) query.status = status;
  if (featured === 'true') query.isFeatured = true;
  if (q) {
    const safeQ = new RegExp(escapeRegex(q), 'i');
    query.$or = [
      { brand: safeQ },
      { model: safeQ },
    ];
  }

  const [vehicles, total] = await Promise.all([
    Vehicle.find(query)
      .populate('seller', 'name phoneNumber email role')
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Vehicle.countDocuments(query),
  ]);

  res.json({ vehicles, page: parseInt(page), pages: Math.ceil(total / limit), total });
};

export default authenticateAdminRole(['marketing'])(handler);
