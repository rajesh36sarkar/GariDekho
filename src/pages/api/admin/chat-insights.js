import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import ChatLog from '@/models/ChatLog';

const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [byBrand, byType, byDistrict, totals, recent] = await Promise.all([
    ChatLog.aggregate([
      { $match: { createdAt: { $gte: since }, 'extractedIntent.brand': { $exists: true, $ne: null } } },
      { $group: { _id: '$extractedIntent.brand', count: { $sum: 1 } } },
      { $sort: { count: -1 } }, { $limit: 10 },
    ]),
    ChatLog.aggregate([
      { $match: { createdAt: { $gte: since }, 'extractedIntent.vehicleType': { $exists: true, $ne: null } } },
      { $group: { _id: '$extractedIntent.vehicleType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    ChatLog.aggregate([
      { $match: { createdAt: { $gte: since }, 'extractedIntent.district': { $exists: true, $ne: null } } },
      { $group: { _id: '$extractedIntent.district', count: { $sum: 1 } } },
      { $sort: { count: -1 } }, { $limit: 10 },
    ]),
    ChatLog.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: null, totalChats: { $sum: 1 }, avgResults: { $avg: '$resultCount' }, zeroResultChats: { $sum: { $cond: [{ $eq: ['$resultCount', 0] }, 1, 0] } } } },
    ]),
    ChatLog.find({ createdAt: { $gte: since } }).select('message resultCount createdAt').sort({ createdAt: -1 }).limit(20),
  ]);

  res.json({
    windowDays: 30,
    totals: totals[0] || { totalChats: 0, avgResults: 0, zeroResultChats: 0 },
    topBrandsAsked: byBrand.map((b) => ({ brand: b._id, count: b.count })),
    byVehicleType: byType.map((t) => ({ type: t._id, count: t.count })),
    topDistrictsAsked: byDistrict.map((d) => ({ district: d._id, count: d.count })),
    recentChats: recent,
  });
};

export default authenticateAdminRole(['accounts'])(handler);
