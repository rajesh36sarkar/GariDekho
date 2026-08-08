import dbConnect from '@/lib/mongodb';
import ServiceArea from '@/models/ServiceArea';
import { haversineKm } from '@/lib/geo';
import { sendApiError } from '@/lib/apiError';

// Public — runs before a visitor has logged in, so this can't require
// authenticate(). Rate limiting isn't applied here on purpose: it's a
// cheap, read-only check against a small collection (a handful of
// launched cities, not thousands), hit once per session by the client
// (see components/gating/ServiceAreaGate.jsx), not per page navigation.
//
// A per-document radius means this can't be answered with a single Mongo
// $near query (that operator sorts by distance from ONE fixed point, not
// "is the visitor within each candidate's own stored radius") — so this
// pulls the active areas (always a small list) and does the distance math
// in application code, same approach lib/ranking.js already takes for
// listing search at this app's scale.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ error: 'lat and lng query params are required.' });
    }

    await dbConnect();
    const activeAreas = await ServiceArea.find({ status: 'active' })
      .select('name district centerPoint radiusKm');

    let match = null;
    for (const area of activeAreas) {
      const distanceKm = haversineKm([lng, lat], area.centerPoint.coordinates);
      if (distanceKm <= area.radiusKm) {
        match = area;
        break;
      }
    }

    return res.json({
      available: !!match,
      area: match ? { id: match._id, name: match.name, district: match.district } : null,
    });
  } catch (error) {
    return sendApiError(res, error, 'service-areas/check');
  }
}
