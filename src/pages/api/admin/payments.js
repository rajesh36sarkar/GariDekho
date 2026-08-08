import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import Payment from '@/models/Payment';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const { page = 1, status } = req.query;
  const limit = 25;
  const query = status ? { status } : {};

  const [payments, total, revenueAgg] = await Promise.all([
    Payment.find(query).populate('user', 'name email phoneNumber').populate('listing', 'brand model')
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Payment.countDocuments(query),
    Payment.aggregate([
      { $match: { status: 'success' } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);

  res.json({
    payments,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total,
    revenueByType: revenueAgg.map((r) => ({ type: r._id, totalRupees: r.total, count: r.count })),
  });
};

export default authenticateAdminRole(['accounts'])(handler);
