/**
 * Firebase Auth (client SDK) error codes we expect to see in normal use,
 * mapped to messages a user can actually act on. Anything not in this
 * map falls back to a generic message rather than showing Firebase's
 * raw "Firebase: Error (auth/xxx)." string.
 *
 * Reference: https://firebase.google.com/docs/reference/js/auth#autherrorcodes
 */
const FIREBASE_ERROR_MESSAGES = {
  'auth/invalid-email': 'That email address looks invalid. Please check and try again.',
  'auth/user-disabled': 'This account has been disabled. Contact support if you think this is a mistake.',
  'auth/user-not-found': 'No account found with that email. Check the email or sign up instead.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/invalid-credential': 'Incorrect email or password. Please try again.',
  'auth/invalid-login-credentials': 'Incorrect email or password. Please try again.',
  'auth/email-already-in-use': 'An account with this email already exists. Please sign in instead.',
  'auth/weak-password': 'That password is too weak — please choose a stronger one.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error — please check your connection and try again.',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/cancelled-popup-request': 'Sign-in was cancelled.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.',
  'auth/account-exists-with-different-credential': 'An account already exists with this email using a different sign-in method.',
  'auth/invalid-api-key': 'This app is not configured correctly (invalid Firebase API key). Please contact support.',
  'auth/api-key-not-valid': 'This app is not configured correctly (invalid Firebase API key). Please contact support.',
  'auth/configuration-not-found': 'Sign-in is not enabled for this app yet. Please contact support.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled. Please contact support.',
};

/**
 * Codes where showing an error to the user would be noise, not signal —
 * e.g. they closed the Google popup themselves. Callers can check this
 * to skip setting error state / showing a toast for these.
 */
const SILENT_CODES = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

export function isSilentAuthError(error) {
  return SILENT_CODES.has(error?.code);
}

/**
 * Turns any error from a Firebase Auth call OR our own axios API call
 * into one clear, displayable message.
 */
export function getAuthErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  // Our own API (axios) error — backend already sends a clean message
  // via lib/apiError.js's sendApiError, so prefer that.
  const apiMessage = error?.response?.data?.error;
  if (apiMessage) return apiMessage;

  // Firebase Auth client SDK error
  if (typeof error?.code === 'string' && FIREBASE_ERROR_MESSAGES[error.code]) {
    return FIREBASE_ERROR_MESSAGES[error.code];
  }

  // Network-level failure with no response at all (server unreachable,
  // CORS, offline, etc.) — axios sets error.request but no error.response.
  if (error?.request && !error?.response) {
    return 'Could not reach the server. Please check your connection and try again.';
  }

  return fallback;
}
