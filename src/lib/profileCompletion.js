import { PHONE_OTP_VERIFICATION_ENABLED } from './constants';

// Single source of truth for "has this user finished onboarding their
// profile" — computed identically everywhere a user object gets
// serialized back to the client: register.js, verify-token.js,
// set-role.js, profile.js, update-profile.js. Previously this exact
// expression was duplicated five times, which meant turning phone OTP
// off/on required five separate edits and was easy to get inconsistent.
// Now there's exactly one place to flip.
export const computeNeedsProfileCompletion = (user) => {
  const missingVerifiedPhone = PHONE_OTP_VERIFICATION_ENABLED && !user.phoneNumber;
  return missingVerifiedPhone || !user.age || !user.gender;
};
