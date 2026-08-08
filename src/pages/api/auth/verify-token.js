import admin from '@/lib/firebase-admin';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import jwt from 'jsonwebtoken';
import { sendApiError } from '@/lib/apiError';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';
import { checkRateLimit } from '@/lib/rateLimit';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  // Found missing during a full codebase re-audit — consistency with
  // the other auth routes' rate limiting.
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const { allowed } = await checkRateLimit(`verify-token:ip:${ip}`, 30, 3600);
  if (!allowed) {
    return res.status(429).json({ error: 'Too many attempts — please wait a bit and try again.' });
  }

  const { idToken, location } = req.body;
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    const email = decoded.email || null;
    const phone = decoded.phone_number || null;
    const name = decoded.name || '';
    const uid = decoded.uid;

    await dbConnect();

    // Find the user by whichever verified identifiers this token actually
    // carries. Each clause is only included when the identifier has a
    // real value — `{ phoneNumber: null }` in MongoDB matches documents
    // where the field is null *or entirely absent*, so including it
    // unconditionally would match an unrelated phone-less account on
    // every Google/email login (and could silently merge two different
    // people into one user record, or collide on the sparse unique index
    // and surface as a 500 to the wrong user entirely).
    const identifierClauses = [];
    if (email) identifierClauses.push({ email });
    if (phone) identifierClauses.push({ phoneNumber: phone });

    let user = identifierClauses.length
      ? await User.findOne({ $or: identifierClauses })
      : null;

    if (!user) {
      user = await User.create({
        email: email || undefined,
        phoneNumber: phone || undefined,
        googleUid: uid,
        name,
        isVerified: true,
        role: 'pending', // new user will choose role later
        location: location ? { type: 'Point', coordinates: [location.lng, location.lat] } : { type: 'Point', coordinates: [0, 0] },
      });
    } else {
      // Only fill in identity fields that are genuinely missing — never
      // overwrite an already-set email/phone with whatever this token
      // happens to carry, so a returning user's verified identity can't
      // be silently rewritten.
      if (email && !user.email) user.email = email;
      if (phone && !user.phoneNumber) user.phoneNumber = phone;
      user.isVerified = true;
      user.googleUid = user.googleUid || uid;
      user.name = user.name || name;
      if (location) {
        user.location = { type: 'Point', coordinates: [location.lng, location.lat] };
      }
      // Older user docs may contain now-invalid enum values on unrelated
      // fields (for example `adminRole: null` from before enum-default
      // hardening). During login we only update identity/session-adjacent
      // fields, so validate modified paths only to avoid blocking sign-in
      // on untouched legacy data.
      await user.save({ validateModifiedOnly: true });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

    // If role is still 'pending', inform frontend so it can show role selector
    const isNew = user.role === 'pending';

    res.status(200).json({
      isNew,
      token,
      user: {
        _id: user._id,
        email: user.email,
        phoneNumber: user.phoneNumber,
        name: user.name,
        role: user.role,
        age: user.age,
        gender: user.gender,
        subscription: user.subscription,
        activeListings: user.activeListings,
        profilePicture: user.profilePicture,
        profilePicturePublicId: user.profilePicturePublicId,
        needsProfileCompletion: computeNeedsProfileCompletion(user),
        accountStatus: user.accountStatus,
        isIdentityVerified: user.isIdentityVerified,
      }
    });
  } catch (error) {
    return sendApiError(res, error, 'auth/verify-token');
  }
}