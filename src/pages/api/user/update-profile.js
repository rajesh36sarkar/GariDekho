import { authenticate } from '@/middleware/auth';
import admin from '@/lib/firebase-admin';
import User from '@/models/User';
import { computeNeedsProfileCompletion } from '@/lib/profileCompletion';
import { sendApiError } from '@/lib/apiError';
import { PHONE_OTP_VERIFICATION_ENABLED } from '@/lib/constants';

const handler = async (req, res) => {
  if (req.method !== 'PUT') return res.status(405).end();
  const { name, age, gender, profilePicture, profilePicturePublicId, district, lat, lng, idToken, phoneNumber } = req.body;
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (name) user.name = name;
    if (age) user.age = age;
    if (gender) user.gender = gender;
    if (profilePicture) user.profilePicture = profilePicture;
    if (profilePicturePublicId) user.profilePicturePublicId = profilePicturePublicId;
    if (district) user.district = district;
    if (lat != null && lng != null) {
      user.location = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
      // A gate decision cached from before the user moved/updated their
      // location is no longer trustworthy — the client clears its
      // sessionStorage cache itself (see LocationSettings.jsx) right
      // after this call succeeds, so the next page load re-checks for
      // real instead of reusing a stale answer.
    }

    if (!PHONE_OTP_VERIFICATION_ENABLED && typeof phoneNumber === 'string' && phoneNumber.trim()) {
      const normalizedPhone = phoneNumber.trim();
      if (!/^\+91\d{10}$/.test(normalizedPhone)) {
        return res.status(400).json({ error: 'Phone number must be in +91XXXXXXXXXX format.' });
      }
      user.phoneNumber = normalizedPhone;
    }

    // Backward compatibility: if caller still submits an idToken from an
    // older client flow, keep accepting Firebase-verified phone claims.
    if (idToken) {
      const decoded = await admin.auth().verifyIdToken(idToken);
      if (!decoded.phone_number) {
        return res.status(400).json({ error: 'That session was not phone-verified.' });
      }
      user.phoneNumber = decoded.phone_number;
      user.isVerified = true;
    }

    await user.save();

    // Account approval gate (trust/verification overhaul): the moment
    // profile completion actually finishes, move the
    // account from 'incomplete' into the admin's review queue. Only
    // fires from 'incomplete' — an already-'approved'/'rejected'/
    // 'pending_review' account editing their profile again (e.g.
    // changing their name later) must never get silently re-queued or
    // have their status clobbered by this save.
    if (user.accountStatus === 'incomplete' && !computeNeedsProfileCompletion(user)) {
      user.accountStatus = 'pending_review';
      await user.save();
    }

    res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        age: user.age,
        gender: user.gender,
        district: user.district,
        location: user.location,
        shop: user.shop,
        role: user.role,
        profilePicture: user.profilePicture,
        profilePicturePublicId: user.profilePicturePublicId,
        subscription: user.subscription,
        activeListings: user.activeListings,
        isAdmin: user.isAdmin,
        adminRole: user.adminRole,
        needsProfileCompletion: computeNeedsProfileCompletion(user),
        accountStatus: user.accountStatus,
        isIdentityVerified: user.isIdentityVerified,
        preferences: user.preferences,
      }
    });
  } catch (err) {
    if (err.code?.startsWith?.('auth/')) {
      return res.status(400).json({ error: 'Phone verification session expired. Please verify again.' });
    }
    return sendApiError(res, err, 'user/update-profile');
  }
};

export default authenticate(handler);