import mongoose from 'mongoose';

// A minimal fixed-window rate limiter backed by Mongo instead of Redis —
// this app doesn't run Redis, and a plain in-memory counter would reset on
// every deploy/restart and wouldn't work across multiple server instances.
// One document per (bucket, windowStart); TTL-indexed so old windows clean
// themselves up automatically.
const rateLimitSchema = new mongoose.Schema({
  key: { type: String, required: true }, // e.g. "listing-create:<userId>"
  windowStart: { type: Date, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true }, // TTL index target
});
rateLimitSchema.index({ key: 1, windowStart: 1 }, { unique: true });
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimitHit = mongoose.models.RateLimitHit || mongoose.model('RateLimitHit', rateLimitSchema);

/**
 * @param {string} key - identifies WHO/WHAT is being limited, e.g. `ai-chat:${userId}`
 * @param {number} max - max hits allowed per window
 * @param {number} windowSeconds - window size
 * @returns {Promise<{allowed: boolean, remaining: number}>}
 */
export async function checkRateLimit(key, max, windowSeconds) {
  const now = new Date();
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
  const expiresAt = new Date(windowStart.getTime() + windowMs * 2); // keep one extra window for safety margin

  const doc = await RateLimitHit.findOneAndUpdate(
    { key, windowStart },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
    { upsert: true, new: true }
  );

  return { allowed: doc.count <= max, remaining: Math.max(0, max - doc.count) };
}

/**
 * Wraps an API handler with a rate limit keyed by the authenticated user
 * (falls back to IP for unauthenticated routes). Call AFTER `authenticate()`
 * if you need req.user, e.g. `authenticate(withRateLimit(handler, {...}))`.
 */
export function withRateLimit(handler, { keyPrefix, max, windowSeconds, message }) {
  return async (req, res) => {
    const who = req.user?._id?.toString() || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anonymous';
    const { allowed, remaining } = await checkRateLimit(`${keyPrefix}:${who}`, max, windowSeconds);
    res.setHeader('X-RateLimit-Remaining', remaining);
    if (!allowed) {
      return res.status(429).json({ error: message || 'Too many requests — please slow down and try again shortly.' });
    }
    return handler(req, res);
  };
}
