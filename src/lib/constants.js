export const VEHICLE_TYPES = ['bike', 'scooter', 'car'];
export const BRANDS = [
  'Hero', 'Honda', 'TVS', 'Bajaj', 'Royal Enfield', 'Suzuki',
  'Yamaha', 'Mahindra', 'Tata', 'Maruti Suzuki', 'Hyundai', 'Ford',
  'Toyota', 'Renault', 'Nissan', 'Volkswagen', 'Skoda'
];

// "How did you hear about us?" — onboarding attribution question (see
// PreferencesPopup.jsx). Not stored as a Mongoose enum on purpose (see
// User.js preferences.howHeard comment) — the API route sanitizes any
// submitted value against this list instead, so adding a new channel here
// is a one-line change with no schema migration.
export const HOW_HEARD_SOURCES = ['friendFamily', 'socialMedia', 'searchEngine', 'advertisement', 'other'];

// Onboarding budget presets — used by PreferencesPopup.jsx. Deliberately
// simple 3-option set (as opposed to the finer-grained search-page
// filters) since this is a quick onboarding tap, not a real search.
export const ONBOARDING_BUDGET_PRESETS = [
  { key: 'under50k', min: null, max: 50000 },
  { key: 'under1L', min: null, max: 100000 },
  { key: 'anyBudget', min: null, max: null },
];

export const MAX_FREE_PHOTOS = 4;

// Feature flag: phone OTP verification during profile completion.
// Temporarily OFF — Google auth only is active for now, per product
// decision. Flip to true once Firebase phone auth is configured/working
// (garidekho.vercel.app added to Firebase Authorized domains, etc.) and
// complete-profile.jsx will show the phone+OTP step again, AND every
// route that computes needsProfileCompletion (via
// lib/profileCompletion.js) will once more require a verified phone
// number before considering a profile complete.
export const PHONE_OTP_VERIFICATION_ENABLED = false;
export const MAX_DEALER_PHOTOS = 10;
export const MAX_FREE_LISTINGS = 2;
export const MAX_DEALER_LISTINGS = 50;
export const DEFAULT_RADIUS = 15; // km

// West Bengal's 23 established districts. (A June 2026 state budget
// announcement proposed 5 more — Kolkata, Basirhat, Sundarban, Jangipur,
// Arambagh — but as of this writing those aren't yet operationally
// notified, so they're left out until addresses/pincodes actually use
// them. Add them here when that happens — nothing else needs to change.)
export const DISTRICTS = [
  'Alipurduar', 'Bankura', 'Birbhum', 'Cooch Behar', 'Dakshin Dinajpur',
  'Darjeeling', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Jhargram', 'Kalimpong',
  'Kolkata', 'Malda', 'Murshidabad', 'Nadia', 'North 24 Parganas',
  'Paschim Bardhaman', 'Paschim Medinipur', 'Purba Bardhaman',
  'Purba Medinipur', 'Purulia', 'South 24 Parganas', 'Uttar Dinajpur',
];

// Dealer/business subscription pricing — one price per (tier, billing
// cycle) combination, per the Phase 2.5 subscription model (see
// lib/subscriptionTiers.js for what each tier actually grants). "trial"
// has no price here since it's free and time-limited, not purchased —
// see /api/dealer/start-trial.
//
// PLACEHOLDER PRICING — these amounts are reasonable guesses, not a
// business decision this build is authorized to make for you. Adjust to
// your actual pricing before taking real payments; nothing else in the
// codebase needs to change if you do, since every route reads these
// constants rather than hardcoding amounts.
export const SUBSCRIPTION_PLANS = {
  pro: {
    monthly: { amount: 999, days: 30, label: 'Pro — Monthly' },
    yearly: { amount: 9999, days: 365, label: 'Pro — Yearly' },
  },
  pro_max: {
    monthly: { amount: 1999, days: 30, label: 'Pro Max — Monthly' },
    yearly: { amount: 19999, days: 365, label: 'Pro Max — Yearly' },
  },
};

// "Bump to Top" — a single listing gets a temporary, bigger ranking boost
// than a plain subscription for a short window. Anyone can buy this, not
// just dealers.
export const PRIORITY_POST = { amount: 99, days: 7 };

// Admin roles (see middleware/adminAuth.js for what each can actually do).
// 'ceo' is a superset of the other two, plus admin-team management.
export const ADMIN_ROLES = ['ceo', 'marketing', 'accounts'];

// Compare Vehicles (see context/CompareContext.jsx). Capped at 3 — enough
// to meaningfully compare options without the comparison table becoming
// too wide to read on a phone screen.
export const MAX_COMPARE_VEHICLES = 3;