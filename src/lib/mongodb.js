import mongoose from 'mongoose';

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

// The MONGODB_URI check used to run at module import time, which throws
// before any API route's own try/catch can catch it (same class of bug
// as firebase-admin.js — see the comment there). Moving the check inside
// dbConnect() means it only throws when a route actually calls it, from
// inside that route's try block, so the person gets a proper JSON error
// instead of a bare 500.
async function dbConnect() {
  if (cached.conn) {
    return cached.conn;
  }

  const MONGODB_URI = process.env.MONGODB_URI;
  if (!MONGODB_URI) {
    throw new Error(
      'MONGODB_URI is not set. Add it in Vercel → Project → Settings → Environment ' +
      'Variables, then redeploy.'
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    // Without this, a rejected connection promise stays cached forever —
    // every subsequent request on this warm serverless instance would
    // keep failing with the SAME stale error until Vercel cold-starts a
    // new instance, even after the actual problem (wrong URI, IP not
    // whitelisted, etc.) was fixed. Clearing it lets the next request
    // try again from scratch.
    cached.promise = null;

    // Re-throw with a specific, diagnosable message instead of letting
    // mongoose's raw driver error (which apiError.js doesn't specially
    // recognize) fall through to a generic "Something went wrong" — this
    // is what actually shows up in Vercel's function logs.
    const reason = err?.message || String(err);
    if (reason.includes('bad auth') || reason.includes('Authentication failed')) {
      throw new Error(`MongoDB authentication failed — check the username/password in MONGODB_URI. (${reason})`);
    }
    if (reason.includes('ENOTFOUND') || reason.includes('querySrv')) {
      throw new Error(`MongoDB host not found — check the cluster address in MONGODB_URI. (${reason})`);
    }
    if (reason.includes('whitelist') || reason.includes('IP') || reason.includes('ETIMEDOUT') || reason.includes('connection timed out')) {
      throw new Error(
        `MongoDB connection timed out — in MongoDB Atlas, go to Network Access and allow ` +
        `access from 0.0.0.0/0 (Vercel's serverless functions use rotating IPs, so a specific ` +
        `IP allowlist will block them). (${reason})`
      );
    }
    throw new Error(`MongoDB connection failed: ${reason}`);
  }

  return cached.conn;
}

export default dbConnect;