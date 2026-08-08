import admin from '@/lib/firebase-admin';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import jwt from 'jsonwebtoken';
import { sendApiError } from '@/lib/apiError';
import { checkRateLimit } from '@/lib/rateLimit';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  // Found missing during a full codebase re-audit.
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const { allowed } = await checkRateLimit(`auth-google:ip:${ip}`, 30, 3600);
  if (!allowed) {
    return res.status(429).json({ error: 'Too many attempts — please wait a bit and try again.' });
  }

  const { idToken } = req.body;
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    const phone = decoded.phone_number || null;
    const email = decoded.email;

    await dbConnect();

    // BUG FIXED (found during a full codebase re-audit): this used to be
    // `$or: [{ phoneNumber: phone }, { email }]` unconditionally — when
    // `phone` is null (most Google accounts have no phone number
    // attached), `{ phoneNumber: null }` matches EVERY user whose
    // phoneNumber is null-or-absent (phoneNumber has a sparse unique
    // index, see models/User.js — sparse means many documents can
    // legitimately have no value there simultaneously), not "this
    // specific person with no phone." findOne() would then return an
    // arbitrary one of those unrelated accounts, and the real matching
    // condition (email) would never even get checked. A phone-less
    // Google sign-in could silently land in a random, unrelated
    // account. Only include each clause when it has a real value —
    // the exact same fix /api/auth/verify-token.js already applied to
    // this identical pattern; this route was just missed at the time.
    const identifierClauses = [];
    if (phone) identifierClauses.push({ phoneNumber: phone });
    if (email) identifierClauses.push({ email });

    let user = identifierClauses.length
      ? await User.findOne({ $or: identifierClauses })
      : null;
    const isNew = !user;

    if (!user) {
      // Create a temporary user with role = 'pending' (not yet assigned)
      user = await User.create({
        phoneNumber: phone || `google_${decoded.uid}`,
        email,
        isVerified: true,
        role: 'pending',   // temporary
        name: decoded.name || '',
        location: { type: 'Point', coordinates: [0, 0] },
      });
    } else {
      // Update existing user
      user.isVerified = true;
      user.name = user.name || decoded.name || '';
      if (decoded.uid) user.googleUid = decoded.uid;
      await user.save();
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

    if (user.role === 'pending') {
      // Return a temporary token with isNew flag
      return res.status(200).json({
        isNew: true,
        token,
        user: {
          _id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
        }
      });
    }

    // Normal return
    res.status(200).json({
      isNew: false,
      token,
      user: {
        _id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        subscription: user.subscription,
        activeListings: user.activeListings,
        needsProfileCompletion: computeNeedsProfileCompletion(user),
        accountStatus: user.accountStatus,
        isIdentityVerified: user.isIdentityVerified,
      }
    });
  } catch (error) {
    return sendApiError(res, error, 'auth/google');
  }
}