import mongoose from 'mongoose';
import { ADMIN_ROLES } from '@/lib/constants';

const pointSchema = {
  type: { type: String, enum: ['Point'], default: 'Point' },
  coordinates: { type: [Number], default: [0, 0] },
};

const userSchema = new mongoose.Schema({
  // =====================================================================
  // SECTION 1 — Identity & account (shared by every user, any role)
  // =====================================================================
  phoneNumber: { type: String, unique: true, sparse: true },
  email: { type: String, unique: true, sparse: true },
  googleUid: String,
  isVerified: { type: Boolean, default: false },
  role: { type: String, enum: ['individual', 'dealer', 'pending'], default: 'pending' },
  name: String,
  age: Number,
  gender: { type: String, enum: ['male', 'female', 'other'], default: undefined },
  profilePicture: String,        // Cloudinary URL
  profilePicturePublicId: String, // Cloudinary public_id for delete/replace

  // ---------------------------------------------------------------------
  // Personal / resident location — where this person actually lives.
  // Used to find nearby listings for them as a buyer, and as the default
  // location for listings an *individual* seller posts. Field names and
  // shape are unchanged from before this file was reorganized into
  // sections, on purpose — existing production users already have data
  // at these exact paths, and renaming them would silently orphan every
  // existing account's location until a migration ran. Kept as-is: zero
  // migration risk.
  // ---------------------------------------------------------------------
  district: { type: String, default: null },
  location: pointSchema,

  // =====================================================================
  // SECTION 2 — Shop / business profile (populated when role === 'dealer')
  // =====================================================================
  // A shop's storefront is a different real-world place from the owner's
  // home, and buyers looking at a dealer's listings care where the
  // *shop* is, not where the owner personally lives. Kept as its own
  // sub-document (rather than reusing `location`/`district` above) so a
  // dealer can set and change these independently of their personal
  // location. Empty/unset until the dealer explicitly fills it in via
  // the dashboard's "Shop Location" settings — see getEffectiveLocation()
  // below for how callers should fall back gracefully until they do.
  shop: {
    name: { type: String, default: null },
    address: { type: String, default: null },
    district: { type: String, default: null },
    location: pointSchema,
  },

  // =====================================================================
  // SECTION 3 — Shopping preferences (from the "what are you looking
  // for" onboarding popup) — used to personalize which listings/AI
  // recommendations get surfaced first. Applies to both roles: a dealer
  // can also browse as a buyer.
  // =====================================================================
  preferences: {
    vehicleTypes: { type: [String], default: [] }, // subset of VEHICLE_TYPES
    brands: { type: [String], default: [] },        // subset of BRANDS
    minBudget: { type: Number, default: null },
    maxBudget: { type: Number, default: null },
    // Why they logged in today — buying, selling, or both. Enum field:
    // MUST use `default: undefined`, never `default: null` — see the
    // adminRole bugfix note above. Mongoose validates enums against the
    // default value itself, and `null` is never a member of the enum.
    purpose: { type: String, enum: ['buy', 'sell', 'both'], default: undefined },
    // Free-text-ish referral source, e.g. 'friendFamily' | 'socialMedia' |
    // 'searchEngine' | 'advertisement' | 'other' — see HOW_HEARD_SOURCES
    // in lib/constants.js. Not an enum on purpose: new sources get added
    // over time and we don't want a schema migration every time marketing
    // adds a channel; the API route sanitizes against the current list.
    howHeard: { type: String, default: null },
    // Whether they said yes/no to "want to post your vehicle on GariDekho?"
    // during onboarding. Plain Boolean, no enum involved, so `default:
    // null` is safe here (the enum-default bug only bites String/Number
    // fields that declare an `enum`).
    wantsToSell: { type: Boolean, default: null },
    // Set the moment the popup is answered OR explicitly skipped, so we
    // never nag on every login — see PreferencesPopup.jsx. Absence of
    // this is what "hasn't been asked yet" means.
    completedAt: { type: Date, default: null },
  },

  // =====================================================================
  // Subscription, moderation, and platform-staff fields
  // =====================================================================
  //
  // Subscription MODEL (Phase 2.5) — deliberately splits three separate
  // questions that used to be conflated into one `plan` string:
  //   1. tier            — WHAT features this dealer gets (trial/pro/pro_max)
  //   2. billingCycle     — HOW they're billed for it (monthly/yearly; not
  //                          meaningful during a trial, which has no cost)
  //   3. status           — whether the above is currently in effect
  //                          (active/expired/cancelled)
  // This split is what lets "Pro Yearly" and "Pro Max Monthly" exist as
  // combinations rather than each needing its own plan string, and lets a
  // trial expire into "no tier" without that being a fourth billing cycle.
  // See lib/subscriptionTiers.js for what each tier actually grants, and
  // /api/dealer/upgrade-trial or similar admin actions for how a dealer
  // moves between tiers.
  subscription: {
    tier: { type: String, enum: ['trial', 'pro', 'pro_max'], default: null },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], default: null },
    status: { type: String, enum: ['active', 'expired', 'cancelled', 'inactive'], default: 'inactive' },
    expiresAt: { type: Date, default: null },
    // Set once, the first time a dealer account is created/verified —
    // used to compute trial eligibility (90 days from THIS date, not from
    // whenever they happen to first open the dashboard) and to show
    // "X days left in your trial" without a separate trialStart field.
    trialStartedAt: { type: Date, default: null },
    autoRenew: { type: Boolean, default: false }, // recorded for display only — Razorpay doesn't auto-charge in this integration (see lib/razorpay.js), so this never triggers a real renewal by itself yet
  },
  // =====================================================================
  // Account approval (trust/verification overhaul) — every account must
  // be reviewed and approved by an admin before it can post anything.
  // Distinct from `isVerified` (which just means "completed Firebase
  // auth," e.g. verified their Google/email identity) and from
  // `isFlaggedForRating` (a post-hoc quality signal on an already-active
  // seller) — this is the pre-posting gate itself.
  //
  // 'pending_review' the instant profile completion + phone OTP are both
  // done (see lib/profileCompletion.js) — an account that hasn't even
  // finished onboarding isn't in the review queue yet, since there's
  // nothing for an admin to look at. Set to 'approved'/'rejected' only
  // by an admin action (see /api/admin/account-approvals). A dealer's
  // approval additionally depends on the WhatsApp verification call
  // outcome recorded below — see dealerVerification.callOutcome.
  accountStatus: { type: String, enum: ['incomplete', 'pending_review', 'approved', 'rejected'], default: 'incomplete' },
  accountStatusNote: { type: String, default: null }, // admin's reason, shown to the user if rejected
  accountReviewedAt: { type: Date, default: null },
  accountReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

  // Manual WhatsApp video-call verification record for dealers — NOT an
  // API integration (WhatsApp doesn't offer a "verify by video call"
  // API; this is a real person on your team calling the dealer on
  // WhatsApp's own consumer app and recording what happened). See
  // /api/admin/account-approvals/[id]/dealer-verification.
  dealerVerification: {
    callOutcome: { type: String, enum: ['not_contacted', 'passed', 'failed', 'unreachable'], default: 'not_contacted' },
    calledAt: { type: Date, default: null },
    calledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: null },
  },
  // Set true once accountStatus first becomes 'approved' AND (for a
  // dealer) dealerVerification.callOutcome is 'passed'. Kept as its own
  // boolean, separate from accountStatus, because the badge should stay
  // visible even if accountStatus is later reset for some reason (e.g. a
  // re-review) — a badge represents "this account has been verified at
  // least once," not "is currently mid-review."
  isIdentityVerified: { type: Boolean, default: false },

  activeListings: { type: Number, default: 0, min: 0 },

  // Monthly free-post allowance for individual sellers (trust/
  // verification overhaul, Phase D) — replaces the old lifetime
  // MAX_FREE_LISTINGS cap for the purposes of "can I post for free right
  // now," though MAX_FREE_LISTINGS still separately caps how many can be
  // LIVE at once (see lib/constants.js — the two are different limits:
  // one is "how many free posts this calendar month," the other is
  // "how many total listings, of any kind, are active simultaneously").
  // Lazily reset — checked and rolled over the moment someone attempts
  // to post, the same pattern already used for Vehicle.isFeatured/
  // priorityBoost expiry and subscription expiry elsewhere in this
  // codebase, rather than a cron job. See lib/freePostAllowance.js.
  freePostsUsedThisMonth: { type: Number, default: 0, min: 0 },
  freePostsMonthKey: { type: String, default: null }, // 'YYYY-MM' of the month freePostsUsedThisMonth counts against; a mismatch means it's stale and should reset to 0 before use
  // Platform staff flag — separate from `role` (buyer/seller type) on purpose,
  // so granting admin access never changes a person's marketplace role.
  isAdmin: { type: Boolean, default: false },
  // Which of the 3 admin portals this staff account sees — only meaningful
  // when isAdmin is true. 'ceo' is a superset of 'marketing' + 'accounts'
  // plus admin-team management; see middleware/adminAuth.js.
  adminRole: { type: String, enum: ADMIN_ROLES, default: undefined },
  isBanned: { type: Boolean, default: false },
  // Denormalized from the Rating collection so listing/search pages don't
  // need an extra query per seller. Recomputed on every new/updated rating
  // — see /api/ratings.
  ratingSummary: {
    average: { type: Number, default: 0 },
    count: { type: Number, default: 0 },
  },
  // Set automatically when ratingSummary drops below 3.0 with enough
  // ratings to be meaningful (see lib/ranking.js RATING_FLAG_THRESHOLD).
  // Surfaces the seller in the admin "Flagged sellers" queue; being flagged
  // does not itself ban them — an admin reviews and decides.
  isFlaggedForRating: { type: Boolean, default: false },
  // Firebase Cloud Messaging tokens for push notifications — a browser/device
  // can have more than one (multiple tabs/devices), and tokens rotate, so
  // this is an array we prune on send failure rather than a single field.
  fcmTokens: { type: [String], default: [] },
}, { timestamps: true });

userSchema.index({ location: '2dsphere' });
userSchema.index({ 'shop.location': '2dsphere' });
// Admin approval queue: "accounts waiting for review" — see
// /api/admin/account-approvals.
userSchema.index({ accountStatus: 1, createdAt: -1 });

/**
 * Returns the coordinates + district that should be used as "this
 * account's location" for seller-side purposes (defaulting a new
 * listing's position, ranking a seller's own listings by district) — the
 * shop's storefront for a dealer who has set one, falling back to their
 * personal location if they haven't yet; the personal location directly
 * for an individual. Centralizing this here means every route that needs
 * it (listing creation, search ranking, the AI assistant) asks the same
 * question the same way instead of re-implementing the role/fallback
 * logic — and behaves correctly for a brand-new dealer who hasn't filled
 * in their shop location yet, rather than returning nothing.
 *
 * Buyer-side lookups (search, AI chat) intentionally do NOT use this —
 * they use `location`/`district` directly, because "where should I look
 * for a vehicle to buy" is always about where the *person* is standing,
 * regardless of whether they also happen to run a shop.
 */
userSchema.methods.getEffectiveLocation = function () {
  const shopHasCoords = this.role === 'dealer' &&
    Array.isArray(this.shop?.location?.coordinates) &&
    this.shop.location.coordinates.some((c) => c !== 0);

  if (shopHasCoords) {
    return {
      coordinates: this.shop.location.coordinates,
      district: this.shop.district || this.district || null,
    };
  }
  return {
    coordinates: Array.isArray(this.location?.coordinates) ? this.location.coordinates : [0, 0],
    district: this.district || null,
  };
};

export default mongoose.models.User || mongoose.model('User', userSchema);
