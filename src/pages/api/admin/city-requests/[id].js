import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import CityRequest from '@/models/CityRequest';
import ServiceArea from '@/models/ServiceArea';
import { sendApiError } from '@/lib/apiError';

const handler = async (req, res) => {
  if (req.method !== 'PATCH') return res.status(405).end();
  const { id } = req.query;
  await dbConnect();

  const request = await CityRequest.findById(id);
  if (!request) return res.status(404).json({ error: 'Request not found.' });

  const { action } = req.body;

  // ---- Simple status update (Contacted / Resolved) ----------------------
  if (action === 'mark') {
    const { status, adminNotes } = req.body;
    if (!['new', 'contacted', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    request.status = status;
    if (adminNotes !== undefined) request.adminNotes = adminNotes;
    request.resolvedBy = req.user._id;
    request.resolvedAt = new Date();
    await request.save();
    return res.json({ request });
  }

  // ---- "Activate this city" — the one-click roadmap action --------------
  if (action === 'activate') {
    if (!Array.isArray(request.location?.coordinates) || request.location.coordinates.length !== 2) {
      // Nothing to seed a ServiceArea's center point from — this request
      // was submitted without location permission granted. Rather than
      // guess coordinates, send the admin to create it manually (they can
      // still resolve this specific request as "converted" once they have).
      return res.status(400).json({
        error: 'This request has no captured location, so a service area can\'t be auto-created from it. Create the service area manually on the Service Areas page, then mark this request resolved.',
      });
    }

    const { radiusKm } = req.body;
    const area = await ServiceArea.create({
      name: request.requestedCity,
      centerPoint: request.location,
      radiusKm: radiusKm ? Number(radiusKm) : 20,
      status: 'active',
      launchedAt: new Date(),
      notes: `Auto-created from a city request submitted by ${request.contactName}.`,
    });

    // Bulk-resolve every other pending request for the same city — a
    // case-insensitive match on the free-text city name, since different
    // people typing the same city won't always capitalize it the same way.
    const cityRegex = new RegExp(`^${request.requestedCity.trim()}$`, 'i');
    await CityRequest.updateMany(
      { requestedCity: cityRegex, status: { $in: ['new', 'contacted'] } },
      { status: 'convertedToActive', resolvedBy: req.user._id, resolvedAt: new Date() }
    );
    request.status = 'convertedToActive';
    request.resolvedBy = req.user._id;
    request.resolvedAt = new Date();
    await request.save();

    return res.json({ area, request });
  }

  return res.status(400).json({ error: 'Unknown action.' });
};

export default authenticateAdminRole(['marketing', 'accounts'])(async (req, res) => {
  try {
    return await handler(req, res);
  } catch (error) {
    return sendApiError(res, error, 'admin/city-requests/[id]');
  }
});
