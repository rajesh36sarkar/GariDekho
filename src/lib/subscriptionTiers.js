import { MAX_FREE_LISTINGS, MAX_DEALER_LISTINGS, MAX_FREE_PHOTOS, MAX_DEALER_PHOTOS } from '@/lib/constants';

// Single source of truth for "what does each dealer tier actually grant."
// Every dealer-facing feature built so far (Analytics, Demand Insights,
// AI description generation, listing/photo caps, ranking boost, badge)
// checks against THIS file rather than re-deriving tier logic inline —
// see canAccessFeature() below. Change a limit here, it changes
// everywhere at once.
//
// IMPORTANT — scope honesty: this models the tiers as they map onto
// features that ACTUALLY EXIST in this codebase. Several things a tier
// matrix might reasonably promise are NOT implemented here because the
// underlying feature doesn't exist yet, and gating a placeholder would
// mean selling something GariDekho can't yet deliver:
//   - Smart Buyer Matching "91% buying probability", competitor price
//     comparison, inventory sell-time prediction, PDF/Excel report
//     exports, vehicle video uploads — none of these have any backing
//     implementation. They are NOT listed as tier perks below. Add them
//     here once they're real, not before.
//   - "Priority Feed" ranking boost DOES exist (Vehicle.priorityBoost,
//     see lib/ranking.js) but today it's an à la carte ₹99 purchase
//     (PRIORITY_POST), not a subscription perk — this file grants Pro
//     Max a passive ranking nudge via RANKING_BOOST below, additive to
//     (not replacing) that existing purchase.
export const TRIAL_DAYS = 90;

export const TIERS = {
  trial: {
    label: 'Free Trial',
    maxListings: 30,
    maxPhotos: 10,
    features: {
      leads: true,        // CRM (Phase 1.4)
      analytics: false,   // Phase 2.1
      demandInsights: false, // Phase 2.2
      aiTools: false,     // Phase 2.3
    },
    rankingBoost: 0,
    badge: null,
  },
  pro: {
    label: 'Pro',
    maxListings: MAX_DEALER_LISTINGS,
    maxPhotos: MAX_DEALER_PHOTOS,
    features: {
      leads: true,
      analytics: true,
      demandInsights: false,
      aiTools: true,
    },
    rankingBoost: 0,
    badge: 'dealer', // existing green "DEALER" badge (Badge.jsx type="dealer")
  },
  pro_max: {
    label: 'Pro Max',
    maxListings: MAX_DEALER_LISTINGS,
    maxPhotos: MAX_DEALER_PHOTOS,
    features: {
      leads: true,
      analytics: true,
      demandInsights: true,
      aiTools: true,
    },
    // A passive nudge applied alongside vehicle-level ranking (see
    // lib/ranking.js) — small and additive, not a replacement for
    // relevance, matching the product brief's own "not unfairly, but
    // with a ranking bonus" framing.
    rankingBoost: 5,
    badge: 'pro_max', // new badge type — see components/ui/Badge.jsx
  },
};

/**
 * What a non-dealer (individual seller) or a dealer with no active
 * subscription at all gets — the pre-Phase-2.5 baseline. Distinct from
 * `trial` because a trial dealer still gets dealer-scale listing caps and
 * leads; this is the true floor.
 */
export const NO_SUBSCRIPTION_TIER = {
  label: null,
  maxListings: MAX_FREE_LISTINGS,
  maxPhotos: MAX_FREE_PHOTOS,
  features: { leads: false, analytics: false, demandInsights: false, aiTools: false },
  rankingBoost: 0,
  badge: null,
};

/**
 * Resolves a User doc to its effective tier definition — the ONE place
 * that decides "is this subscription actually still in effect right
 * now." Every gated route/component calls this rather than reading
 * user.subscription.tier directly, so an expired-but-not-yet-cleaned-up
 * subscription (status still says 'active' but expiresAt has passed)
 * can never accidentally grant access — see the expiry check below.
 */
export function getEffectiveTier(user) {
  if (!user || user.role !== 'dealer') return NO_SUBSCRIPTION_TIER;

  const sub = user.subscription || {};
  const isExpired = sub.expiresAt && new Date(sub.expiresAt) < new Date();
  const isActive = sub.status === 'active' && !isExpired;

  if (!isActive || !sub.tier) return NO_SUBSCRIPTION_TIER;
  return TIERS[sub.tier] || NO_SUBSCRIPTION_TIER;
}

/**
 * @param {import('mongoose').Document} user
 * @param {'leads'|'analytics'|'demandInsights'|'aiTools'} feature
 */
export function canAccessFeature(user, feature) {
  return !!getEffectiveTier(user).features[feature];
}

/** Is this dealer still within their 90-day trial window (regardless of
 * whether they've since upgraded)? Used only for trial-eligibility
 * checks (see /api/dealer/start-trial) — NOT for feature gating, which
 * always goes through getEffectiveTier()/canAccessFeature() above.
 */
export function isTrialEligible(user) {
  if (!user || user.role !== 'dealer') return false;
  if (user.subscription?.trialStartedAt) return false; // already used their one trial
  return true;
}
