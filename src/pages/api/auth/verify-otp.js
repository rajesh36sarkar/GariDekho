import admin from '@/lib/firebase-admin';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import jwt from 'jsonwebtoken';
import { sendApiError } from '@/lib/apiError';
import { checkRateLimit } from '@/lib/rateLimit';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { idToken, phoneNumber, location } = req.body;

  // Explicit guard, found during a full codebase re-audit: without this,
  // an omitted phoneNumber (undefined) combined with a Firebase token
  // that also has no phone_number claim would pass the mismatch check
  // below (undefined !== undefined is false), and then
  // User.findOne({ phoneNumber: undefined }) doesn't filter on that
  // field at all in Mongoose — it would match an arbitrary, unrelated
  // document rather than correctly finding no user. This route is
  // specifically for phone-based verification, so a real caller always
  // has one.
  if (!phoneNumber) {
    return res.status(400).json({ error: 'phoneNumber is required' });
  }

  // Rate-limited by the phone number being verified (not by IP — this
  // matters more per-account than per-connection, since the actual OTP
  // send/verify challenge is Firebase's own client-side flow with its
  // own protections; this is defense-in-depth against a valid token
  // being replayed against this route repeatedly, not the OTP guess
  // surface itself). Found missing during a full codebase re-audit.
  if (phoneNumber) {
    const { allowed } = await checkRateLimit(`verify-otp:${phoneNumber}`, 10, 3600);
    if (!allowed) {
      return res.status(429).json({ error: 'Too many attempts — please wait a bit and try again.' });
    }
  }

  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    if (decoded.phone_number !== phoneNumber) {
      return res.status(400).json({ error: 'Phone number mismatch' });
    }

    await dbConnect();

    let user = await User.findOne({ phoneNumber });
    if (!user) {
      user = await User.create({
        phoneNumber,
        isVerified: true,
        location: location
          ? { type: 'Point', coordinates: [location.lng, location.lat] }
          : undefined,
      });
    } else {
      user.isVerified = true;
      if (location) {
        user.location = { type: 'Point', coordinates: [location.lng, location.lat] };
      }
      await user.save();
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

    res.status(200).json({
      _id: user._id,
      phoneNumber: user.phoneNumber,
      role: user.role,
      name: user.name,
      subscription: user.subscription,
      token,
    });
  } catch (error) {
    return sendApiError(res, error, 'auth/verify-otp');
  }
}