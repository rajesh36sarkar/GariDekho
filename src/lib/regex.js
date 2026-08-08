// Escapes RegExp special characters so user-supplied search text can be
// safely interpolated into `new RegExp(...)` for MongoDB queries.
//
// Without this, any endpoint that does `new RegExp(userInput, 'i')` lets a
// caller submit a pattern like `(a+)+$` (ReDoS — can hang the query/event
// loop) or metacharacters that change what the query matches. Both the
// public /api/listings/search endpoint (unauthenticated) and the admin
// search endpoints built regexes directly from query params, so this is
// shared rather than duplicated per-file.
export function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
