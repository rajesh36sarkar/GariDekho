import Lead from '@/models/Lead';

/**
 * Ensures a Lead exists for this (buyer, vehicle) pair, creating one if
 * needed or bumping contactCount/lastContactedAt if one already exists —
 * the exact logic /api/leads/index.js's POST handler used inline before
 * this was extracted, now shared with /api/messages/index.js (Phase 3.5)
 * so a chat message creates/touches a lead the same way a Call/WhatsApp
 * tap does, without two slightly-different copies of this logic drifting
 * apart over time.
 *
 * Caller is responsible for having already confirmed: the vehicle's
 * seller is a dealer, and the buyer isn't the seller themselves — see
 * both call sites for that check, since the reasons to bail early differ
 * slightly (leads/index.js responds `{tracked: false}`, messages should
 * still let a seller preview-message flow fail with a clear error rather
 * than silently not tracking).
 *
 * @param {Object} params
 * @param {import('mongoose').Types.ObjectId|string} params.dealerId
 * @param {import('mongoose').Document} params.buyer - full User doc (needs .name/.phoneNumber for the snapshot)
 * @param {import('mongoose').Types.ObjectId|string} params.vehicleId
 * @param {'call'|'whatsapp'|'chat'} params.contactMethod
 * @returns {Promise<import('mongoose').Document>} the Lead, created or updated
 */
export async function ensureLead({ dealerId, buyer, vehicleId, contactMethod }) {
  const existing = await Lead.findOne({ buyer: buyer._id, vehicle: vehicleId });
  if (existing) {
    // Repeat contact — bump the activity signal instead of creating a
    // duplicate row (see Lead model's contactCount/unique-index
    // comments). Does NOT reset status back to 'new' — the dealer's own
    // CRM progress on this lead (e.g. already marked 'negotiating')
    // shouldn't be undone just because the buyer reached out again via a
    // different channel.
    existing.contactCount += 1;
    existing.lastContactedAt = new Date();
    await existing.save();
    return existing;
  }

  return Lead.create({
    dealer: dealerId,
    buyer: buyer._id,
    vehicle: vehicleId,
    contactMethod,
    buyerName: buyer.name || null,
    buyerPhone: buyer.phoneNumber || null,
  });
}
