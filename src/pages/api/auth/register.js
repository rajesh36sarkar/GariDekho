import admin from '@/lib/firebase-admin';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import jwt from 'jsonwebtoken';
import { sendApiError } from '@/lib/apiError';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';
import { checkRateLimit } from '@/lib/rateLimit';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  // Found missing during a full codebase re-audit — added for
  // defense-in-depth consistency with the other auth routes, even
  // though this route already requires a verified Firebase idToken
  // before doing anything (see the SECURITY comment below), which
  // already narrows the abuse surface significantly compared to the
  // OTP route.
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const { allowed } = await checkRateLimit(`register:ip:${ip}`, 20, 3600);
  if (!allowed) {
    return res.status(429).json({ error: 'Too many attempts — please wait a bit and try again.' });
  }

  // SECURITY: this endpoint used to trust `email` and `uid` straight from
  // the request body with no proof the caller actually owns that Firebase
  // account. That let anyone POST here directly with someone else's email
  // address (skipping the Firebase signup step the UI normally does first)
  // and receive a valid 30-day JWT for a brand-new account under that
  // email — pre-registering it before the real owner ever signs up. Since
  // /api/auth/verify-token finds users by email, the real owner logging in
  // later via Google/email would land in that pre-created account, which
  // the attacker's token could still access. Fix: require and verify the
  // Firebase idToken here, the same way every other auth endpoint does,
  // and take email/uid from the verified token — never from the body.
  const { idToken, phoneNumber, name, age, gender } = req.body;

  if (!idToken) return res.status(400).json({ error: 'Missing idToken' });

  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    const email = decoded.email;
    const uid = decoded.uid;

    if (!email) return res.status(400).json({ error: 'Firebase account has no email' });

    await dbConnect();

    // Check if user already exists
    let user = await User.findOne({ email });
    if (user) {
      // User already registered; we could update details here
      return res.status(400).json({ error: 'User already exists' });
    }

    user = await User.create({
      email,
      phoneNumber: phoneNumber?.trim() || undefined,
      name,
      age,
      gender,
      googleUid: uid, // or create a separate field
      isVerified: true,
      role: 'individual', // default role
      location: { type: 'Point', coordinates: [0, 0] },
    });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

    res.status(201).json({
      token,
      user: {
        _id: user._id,
        email: user.email,
        phoneNumber: user.phoneNumber,
        name: user.name,
        age: user.age,
        gender: user.gender,
        role: user.role,
        profilePicture: user.profilePicture,
        profilePicturePublicId: user.profilePicturePublicId,
        subscription: user.subscription,
        activeListings: user.activeListings,
        needsProfileCompletion: computeNeedsProfileCompletion(user),
        preferences: user.preferences,
      }
    });
  } catch (error) {
    return sendApiError(res, error, 'auth/register');
  }
}