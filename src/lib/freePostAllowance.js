// Monthly free-post allowance for individual sellers (trust/
// verification overhaul, Phase D — "1 free listing per month, resets
// monthly, not lifetime"). Dealers don't use this at all — their
// posting is governed entirely by their subscription tier's
// maxListings (see lib/subscriptionTiers.js); this module is
// individual-seller-only.

const CURRENT_MONTH_KEY = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * Returns how many free posts this user has left THIS calendar month,
 * lazily rolling their counter over to 0 first if freePostsMonthKey
 * doesn't match the current month — same lazy-reset philosophy as the
 * subscription-expiry sweep and Vehicle.isFeatured expiry elsewhere in
 * this codebase (checked/corrected at the moment it's read, no cron job
 * needed). Does NOT save the user doc itself — callers that are about
 * to consume a free post should apply the reset and the increment in
 * the same save, see consumeFreePost() below; a caller that's just
 * checking (e.g. to show "you have 1 free post left" in the UI) can use
 * this without persisting anything.
 */
export function freePostsRemaining(user) {
  const monthKey = CURRENT_MONTH_KEY();
  const used = user.freePostsMonthKey === monthKey ? user.freePostsUsedThisMonth : 0;
  return Math.max(0, 1 - used); // exactly 1 free post/month, per the product spec
}

/**
 * Marks one free post as used for the current month on an already-loaded
 * user doc — rolls the counter over first if it's stale, then
 * increments. Caller is responsible for calling user.save() afterward
 * (same "caller saves" convention as the rest of this codebase's
 * lazy-update helpers) and for having already confirmed
 * freePostsRemaining(user) > 0 before calling this — this function
 * doesn't re-check that itself, so it's not accidentally safe to call
 * when the allowance is already exhausted.
 */
export function consumeFreePost(user) {
  const monthKey = CURRENT_MONTH_KEY();
  if (user.freePostsMonthKey !== monthKey) {
    user.freePostsMonthKey = monthKey;
    user.freePostsUsedThisMonth = 0;
  }
  user.freePostsUsedThisMonth += 1;
}
