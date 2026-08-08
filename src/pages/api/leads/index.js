import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Lead from '@/models/Lead';
import Vehicle from '@/models/Vehicle';
import { sendApiError } from '@/lib/apiError';
import { ensureLead } from '@/lib/ensureLead';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

const handler = async (req, res) => {
  await dbConnect();

  // GET /api/leads — the signed-in dealer's own leads, newest activity
  // first. No query params: a dealer only ever sees their own leads
  // (never another dealer's) — see /api/leads/[id].js for the same
  // ownership check on the update side. Capped at 500 — found unbounded
  // during a full codebase re-audit; a long-running dealer account could
  // otherwise accumulate leads indefinitely with no ceiling on this
  // query's cost or response size. 500 is generous for the dashboard's
  // own LeadsSection.jsx, which renders this as a scrollable list, not
  // a paginated one — worth adding real pagination if a dealer ever
  // actually approaches this cap in practice.
  if (req.method === 'GET') {
    try {
      const leads = await Lead.find({ dealer: req.user._id })
        .sort({ lastContactedAt: -1 })
        .populate('vehicle', 'brand model year price images status')
        .populate('buyer', 'name phoneNumber')
        .limit(500);
      return res.json({ leads });
    } catch (err) {
      return sendApiError(res, err, 'leads/list');
    }
  }

  // POST /api/leads  { vehicleId, contactMethod: 'call'|'whatsapp' }
  // Called from ListingDetail.jsx the moment a signed-in buyer taps Call
  // or WhatsApp on a DEALER's listing (never for an individual seller's
  // — see the role check below). Fire-and-forget from the caller's
  // point of view is fine here (unlike saved-search matching): this
  // isn't a notification pipeline the buyer is waiting on, it's a
  // background CRM record for the dealer, so the client can safely not
  // await a slow response before opening the tel:/wa.me link.
  if (req.method === 'POST') {
    // Trust/verification overhaul, Phase A.2 — a Call/WhatsApp tap is
    // "contacting a seller" exactly as named in the roadmap, so it needs
    // the same server-side profile-completion gate as chat messaging
    // just above — not the accountStatus==='approved' gate (that one's
    // reserved for posting, per Phase B.1).
    if (computeNeedsProfileCompletion(req.user)) {
      return res.status(403).json({ error: 'Please complete your profile and verify your phone number first.', needsProfileCompletion: true });
    }
    try {
      const { vehicleId, contactMethod } = req.body || {};
      if (!vehicleId || !['call', 'whatsapp'].includes(contactMethod)) {
        return res.status(400).json({ error: 'vehicleId and a valid contactMethod are required' });
      }

      const vehicle = await Vehicle.findById(vehicleId).populate('seller', 'role');
      if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });

      // Leads are dealer CRM infrastructure specifically — an individual
      // seller's listing never generates one, matching the product
      // brief's framing that this is a paying-dealer feature.
      if (vehicle.seller?.role !== 'dealer') {
        return res.status(200).json({ tracked: false });
      }

      // A seller contacting their own listing (e.g. previewing it) isn't
      // a real lead.
      if (vehicle.seller._id.toString() === req.user._id.toString()) {
        return res.status(200).json({ tracked: false });
      }

      const lead = await ensureLead({ dealerId: vehicle.seller._id, buyer: req.user, vehicleId: vehicle._id, contactMethod });
      return res.status(lead.contactCount > 1 ? 200 : 201).json({ tracked: true, lead });
    } catch (err) {
      // A duplicate-key race (two rapid clicks before the first request's
      // findOne/create round-trip finishes) lands here — the lead exists
      // either way, so report success rather than a real error.
      if (err.code === 11000) return res.json({ tracked: true });
      return sendApiError(res, err, 'leads/create');
    }
  }

  return res.status(405).end();
};

export default authenticate(handler);
