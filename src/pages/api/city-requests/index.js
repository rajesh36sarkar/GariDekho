import dbConnect from '@/lib/mongodb';
import CityRequest from '@/models/CityRequest';
import { sendApiError } from '@/lib/apiError';
import { checkRateLimit } from '@/lib/rateLimit';

// Public — the person submitting this isn't a registered user (that's the
// whole point: they hit the "not available yet" gate before ever getting
// to sign up). No auth, but does require at least a name and a way to
// reach them, plus the city they're asking about.
//
// Rate-limited by IP (same pattern as the unauthenticated path of
// /api/ai/chat.js) — this is a public write endpoint with no auth at
// all, so without this, a script could flood the admin's city-requests
// queue (a real business-expansion signal per the product brief) with
// junk, or just hammer the database. Found missing during a full
// codebase re-audit rather than at the time this route was first built.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const { allowed } = await checkRateLimit(`city-request:ip:${ip}`, 5, 3600);
  if (!allowed) {
    return res.status(429).json({ error: 'Too many requests submitted from this connection — please try again later.' });
  }

  try {
    const { requestedCity, contactName, contactPhone, contactEmail, message, lat, lng } = req.body;

    if (!requestedCity?.trim() || !contactName?.trim()) {
      return res.status(400).json({ error: 'Please share your name and which city/area you\'re asking about.' });
    }
    if (!contactPhone?.trim() && !contactEmail?.trim()) {
      return res.status(400).json({ error: 'Please share a phone number or email so we can reach you.' });
    }

    await dbConnect();
    const request = await CityRequest.create({
      requestedCity: requestedCity.trim(),
      contactName: contactName.trim(),
      contactPhone: contactPhone?.trim() || null,
      contactEmail: contactEmail?.trim() || null,
      message: message?.trim() || '',
      location: lat != null && lng != null
        ? { type: 'Point', coordinates: [Number(lng), Number(lat)] }
        : undefined,
    });

    return res.status(201).json({ request: { id: request._id } });
  } catch (error) {
    return sendApiError(res, error, 'city-requests');
  }
}
