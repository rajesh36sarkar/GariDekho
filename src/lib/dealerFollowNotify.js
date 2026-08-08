import Wishlist from '@/models/Wishlist';
import { notifyUser } from '@/lib/notifications';

// How many followers to notify per new listing, as a safety cap — a
// popular dealer with hundreds of followers posting routinely shouldn't
// fan out to hundreds of push notifications on every single listing;
// this is a courtesy alert ("someone you follow has new inventory"),
// not a guarantee every follower is individually pinged forever. Loosely
// mirrors the spirit of MAX_RANKING_CANDIDATES elsewhere in this
// codebase — a sane upper bound rather than an unbounded fan-out.
const MAX_FOLLOWERS_NOTIFIED = 200;

/**
 * Call this right after a new Vehicle is created by a DEALER (see
 * /api/listings/index.js) — notifies everyone following that dealer
 * (Wishlist docs with `dealer` set, from the "Save Dealer" button on
 * DealerProfile.jsx — Phase 1.1) that new inventory is up.
 *
 * Should be awaited by the caller, same reasoning as every other
 * notifyUser()-based side effect in this file's sibling
 * savedSearchMatch.js: Vercel's serverless runtime can freeze/kill an
 * unawaited promise the instant the response is sent. Never throws —
 * a notification-fan-out bug must never turn into a failed listing
 * creation.
 *
 * @param {import('mongoose').Document} vehicle - a freshly created Vehicle doc
 * @param {import('mongoose').Document} seller - the seller who posted it (only called for dealers — see caller)
 */
export async function notifyDealerFollowers(vehicle, seller) {
  try {
    const followers = await Wishlist.find({ dealer: seller._id })
      .select('user')
      .limit(MAX_FOLLOWERS_NOTIFIED);

    if (followers.length === 0) return;

    const sellerLabel = seller.shop?.name || seller.name || 'A dealer you follow';

    // Sequential, not Promise.all — notifyUser already does its own
    // per-user DB lookup + Firebase call internally, and this can run up
    // to MAX_FOLLOWERS_NOTIFIED times; firing them all concurrently would
    // spike simultaneous outbound Firebase requests for what is, in
    // practice, a small list almost all the time (most dealers won't
    // have 200 followers). Simplicity over micro-optimizing a rare case.
    for (const follow of followers) {
      await notifyUser(follow.user, {
        title: `${sellerLabel} posted a new listing 🚘`,
        body: `${vehicle.brand} ${vehicle.model || ''} — ₹${vehicle.price?.toLocaleString('en-IN')}`,
        data: { type: 'dealer_follow_new_listing', vehicleId: String(vehicle._id), dealerId: String(seller._id) },
      });
    }
  } catch (err) {
    // Never let a follower-notification bug affect the listing-creation
    // request that triggered it — same reasoning as matchSavedSearches.
    console.error('notifyDealerFollowers failed', err.message);
  }
}
