import User from '@/models/User';

/**
 * Flips any subscription whose expiresAt has passed from 'active' to
 * 'expired' — the same lazy-expiry pattern already used for
 * Vehicle.isFeatured/priorityBoost in listings/search.js, extracted into
 * a shared helper (found duplicated-and-partially-missing during a full
 * codebase re-audit — it existed inline in admin/users/index.js but
 * admin/stats.js's "active dealer subscriptions" count had no equivalent
 * sweep, so it could report a stale, inflated number whenever nobody had
 * loaded the users page recently to trigger it).
 *
 * Gated dealer-feature routes (analytics, demand insights, AI tools,
 * listing caps) never depended on this sweep in the first place — they
 * always resolve through getEffectiveTier() in lib/subscriptionTiers.js,
 * which independently re-checks expiresAt on every call regardless of
 * whether this sweep has run. This helper exists purely so ADMIN-FACING
 * displays and counts don't lag behind that same reality.
 *
 * Call this before any admin query that reads subscription.status
 * directly from the database.
 */
export async function sweepExpiredSubscriptions() {
  await User.updateMany(
    { 'subscription.status': 'active', 'subscription.expiresAt': { $ne: null, $lt: new Date() } },
    { 'subscription.status': 'expired' }
  );
}
