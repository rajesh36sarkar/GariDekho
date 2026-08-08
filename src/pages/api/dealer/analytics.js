import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Vehicle from '@/models/Vehicle';
import Lead from '@/models/Lead';
import Wishlist from '@/models/Wishlist';
import Event from '@/models/Event';
import { sendApiError } from '@/lib/apiError';
import { canAccessFeature } from '@/lib/subscriptionTiers';

// GET /api/dealer/analytics — everything a dealer can see about how
// their own listings are performing. Gated behind the Phase 2.5
// subscription model: Pro and Pro Max both get it, a Free Trial dealer
// does not (see lib/subscriptionTiers.js TIERS.trial.features.analytics
// — this matches the product brief's own feature-gating matrix).
//
// IMPORTANT — what this honestly can and can't show, given what's
// actually tracked in this codebase (see roadmap doc, Phase 2.1):
//   ✅ Views per listing        — Vehicle.viewCount (added alongside this
//                                  endpoint; see /api/listings/[id].js)
//   ✅ Saves per listing         — Wishlist docs with vehicle === this one
//   ✅ Leads per listing         — Lead docs with vehicle === this one
//   ✅ Calls vs WhatsApp split   — Lead.contactMethod (first-contact only;
//                                  a repeat contact via the other channel
//                                  isn't separately recorded, see Lead
//                                  model's contactCount comment)
//   ✅ Conversion rate           — won leads / total leads
//   ✅ Sold count                — Vehicle.status === 'sold'
//   🕐 "Views over time" chart   — NOW buildable going forward: Phase 3's
//                                  event-logging groundwork added a real
//                                  timestamped view-event log (see
//                                  models/Event.js, wired into
//                                  /api/listings/[id].js alongside the
//                                  viewCount increment). Included below
//                                  as viewsLast30Days — but there's no
//                                  historical backfill possible (events
//                                  only exist from when that logging
//                                  started), so this will show mostly
//                                  empty days until real traffic
//                                  accumulates. Shown as real, sparse
//                                  data rather than hidden or faked.
//   ❌ "Chats" count             — no messaging system exists yet
//                                  (Phase 3.5 in the roadmap); omitted
//                                  entirely rather than shown as 0,
//                                  which would look like real data.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  await dbConnect();

  if (!canAccessFeature(req.user, 'analytics')) {
    return res.status(403).json({ error: 'Analytics is available on the Pro and Pro Max plans.', requiresUpgrade: true });
  }

  try {
    const vehicles = await Vehicle.find({ seller: req.user._id })
      .select('brand model year price images status viewCount createdAt')
      .sort({ createdAt: -1 });

    const vehicleIds = vehicles.map((v) => v._id);

    const [leadsByVehicle, savesByVehicle, dealerFollowCount, allLeads, viewsPerDay] = await Promise.all([
      Lead.aggregate([
        { $match: { vehicle: { $in: vehicleIds } } },
        { $group: { _id: '$vehicle', count: { $sum: 1 }, calls: { $sum: { $cond: [{ $eq: ['$contactMethod', 'call'] }, 1, 0] } }, whatsapp: { $sum: { $cond: [{ $eq: ['$contactMethod', 'whatsapp'] }, 1, 0] } } } },
      ]),
      Wishlist.aggregate([
        { $match: { vehicle: { $in: vehicleIds } } },
        { $group: { _id: '$vehicle', count: { $sum: 1 } } },
      ]),
      Wishlist.countDocuments({ dealer: req.user._id }),
      // Fetched separately (not just via the per-vehicle aggregate above)
      // because the dealer-wide conversion rate and status breakdown
      // need every lead regardless of which vehicle it's on.
      Lead.find({ dealer: req.user._id }).select('status vehicle'),
      // Real per-day view counts across all this dealer's listings, from
      // the Event log (see models/Event.js) — see this file's header
      // comment for why this will be sparse until real traffic
      // accumulates from when that logging started.
      Event.aggregate([
        { $match: { type: 'view', vehicle: { $in: vehicleIds }, createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const leadsMap = Object.fromEntries(leadsByVehicle.map((l) => [String(l._id), l]));
    const savesMap = Object.fromEntries(savesByVehicle.map((s) => [String(s._id), s.count]));

    const perListing = vehicles.map((v) => {
      const leadStats = leadsMap[String(v._id)] || { count: 0, calls: 0, whatsapp: 0 };
      return {
        _id: v._id,
        brand: v.brand,
        model: v.model,
        year: v.year,
        price: v.price,
        status: v.status,
        image: v.images?.[0]?.url || null,
        views: v.viewCount || 0,
        saves: savesMap[String(v._id)] || 0,
        leads: leadStats.count,
        calls: leadStats.calls,
        whatsapp: leadStats.whatsapp,
      };
    });

    const statusBreakdown = { new: 0, contacted: 0, negotiating: 0, won: 0, lost: 0 };
    for (const lead of allLeads) statusBreakdown[lead.status] = (statusBreakdown[lead.status] || 0) + 1;

    const totalLeads = allLeads.length;
    const wonLeads = statusBreakdown.won;
    // Conversion rate is only meaningful once a lead has actually been
    // resolved either way — leads still sitting in new/contacted/
    // negotiating aren't failures, they just haven't concluded yet, so
    // they're excluded from the denominator rather than counted against
    // the dealer.
    const resolvedLeads = wonLeads + statusBreakdown.lost;

    const totals = {
      totalListings: vehicles.length,
      activeListings: vehicles.filter((v) => v.status === 'active').length,
      soldListings: vehicles.filter((v) => v.status === 'sold').length,
      totalViews: vehicles.reduce((sum, v) => sum + (v.viewCount || 0), 0),
      totalSaves: perListing.reduce((sum, v) => sum + v.saves, 0),
      totalLeads,
      dealerFollowers: dealerFollowCount, // buyers who saved this dealer (see Wishlist type='dealer')
      statusBreakdown,
      conversionRate: resolvedLeads > 0 ? Math.round((wonLeads / resolvedLeads) * 100) : null,
    };

    // Best/worst performing listings by view count — a quick "what's
    // working" signal without the dealer having to scan the whole table.
    const byViews = [...perListing].sort((a, b) => b.views - a.views);

    res.json({
      totals,
      listings: perListing,
      topViewed: byViews.slice(0, 3),
      // Real data, but expect it sparse — see this file's header comment
      // on why there's no historical backfill possible.
      viewsLast30Days: viewsPerDay.map((d) => ({ date: d._id, count: d.count })),
    });
  } catch (err) {
    return sendApiError(res, err, 'dealer/analytics');
  }
};

export default authenticate(handler);
