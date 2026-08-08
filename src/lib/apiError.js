/**
 * Central error classifier for API routes.
 *
 * Route handlers stay simple (one try/catch, call sendApiError in the
 * catch block) while this file owns the knowledge of what each
 * dependency's errors actually look like. Add a new `if` branch here
 * when a new failure mode needs its own message — never re-implement
 * this switch inline in a route.
 *
 * Usage:
 *   try { ... } catch (error) { return sendApiError(res, error); }
 */

/**
 * Maps a caught error to an { status, code, message } triple.
 * Never throws — always returns something safe to send to the client.
 */
export function classifyApiError(error) {
  // --- Our own "missing/invalid configuration" errors -----------------
  // firebase-admin.js and mongodb.js throw plain Errors with these
  // markers when an env var is missing or malformed. That's an ops
  // problem, not the caller's fault, so it's a 500 with the real
  // message (safe to expose — it only names which env var is wrong,
  // never a secret value) rather than a generic 401/400.
  if (
    error?.message?.includes('FIREBASE_SERVICE_ACCOUNT_KEY') ||
    error?.message?.includes('MONGODB_URI') ||
    error?.message?.includes('MongoDB') ||
    error?.message?.includes('JWT_SECRET')
  ) {
    return { status: 500, code: 'server_misconfigured', message: error.message.slice(0, 300) };
  }

  // --- Firebase Admin verifyIdToken() errors ---------------------------
  // These all carry error.code like 'auth/id-token-expired'. Distinguish
  // "your session expired, please try again" (expected, happens
  // naturally) from anything else so the client can react appropriately
  // (e.g. silently retry vs. show a message).
  if (typeof error?.code === 'string' && error.code.startsWith('auth/')) {
    const expired = error.code === 'auth/id-token-expired' || error.code === 'auth/session-cookie-expired';
    const revoked = error.code === 'auth/id-token-revoked';
    return {
      status: 401,
      code: error.code,
      message: expired
        ? 'Your session has expired. Please sign in again.'
        : revoked
        ? 'This session is no longer valid. Please sign in again.'
        : 'We could not verify your sign-in. Please try again.',
    };
  }

  // --- MongoDB duplicate-key (E11000) ----------------------------------
  // Can legitimately happen even with correct application logic: two
  // near-simultaneous requests (e.g. a double-clicked submit, or two
  // browser tabs) can both pass a `findOne` check before either
  // `save()`/`create()` finishes, and the second write collides on a
  // unique index. This is a request-level conflict, not a server bug —
  // report it as 409 so the client knows retrying the *read* (not
  // blindly resubmitting the same write) will resolve it.
  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || 'value';
    return {
      status: 409,
      code: 'duplicate_key',
      message: `An account with this ${field} already exists. Please sign in instead.`,
    };
  }

  // --- Mongoose schema validation ---------------------------------------
  if (error?.name === 'ValidationError') {
    const firstIssue = Object.values(error.errors || {})[0];
    return {
      status: 400,
      code: 'validation_error',
      message: firstIssue?.message || 'The submitted data is invalid.',
    };
  }

  // --- Mongoose CastError (malformed ObjectId, wrong type, etc.) --------
  // Happens whenever a route passes a client-supplied id straight into a
  // query (e.g. `Vehicle.exists({ _id: id })`) and that id isn't a valid
  // ObjectId — a typo'd URL, a stale bookmark, or a tampered request body.
  // Not the caller's fault in the "bad password" sense, but it is a bad
  // request, not a server bug — 400, not 500.
  if (error?.name === 'CastError') {
    return { status: 400, code: 'invalid_id', message: `Invalid ${error.path || 'id'} value.` };
  }

  // --- jsonwebtoken errors (bad/expired app JWT, not the Firebase token) --
  if (error?.name === 'JsonWebTokenError' || error?.name === 'TokenExpiredError') {
    return { status: 401, code: 'invalid_session', message: 'Your session is invalid. Please sign in again.' };
  }

  // --- Fallback: unknown error ------------------------------------------
  // Never leak internal error.message for anything we don't recognize —
  // it could contain stack details or dependency internals. The full
  // error is still logged server-side by the caller before this runs.
  return { status: 500, code: 'internal_error', message: 'Something went wrong. Please try again.' };
}

/**
 * Logs the full error server-side (for Vercel/CloudWatch logs) and sends
 * a classified, safe JSON error response to the client.
 */
export function sendApiError(res, error, context) {
  console.error(context ? `[${context}]` : '[api]', error);
  const { status, code, message } = classifyApiError(error);
  return res.status(status).json({ error: message, code });
}
