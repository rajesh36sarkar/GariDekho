/**
 * One-off bootstrap: create (or promote) Rajesh Sarkar as the top (CEO)
 * admin directly in MongoDB — bypassing the app's signup/login API
 * entirely. Use this if you can't sign up/log in through the app yet
 * (e.g. before the adminRole-null fix is deployed), since you already
 * have a real Firebase account (UID given below) for this person.
 *
 * This is idempotent: if a user with this email OR this Firebase UID
 * already exists, it just promotes that existing document to CEO admin
 * instead of creating a duplicate. Safe to run more than once.
 *
 * Usage:
 *   MONGODB_URI="mongodb+srv://..." node scripts/bootstrap-rajesh-admin.js
 */
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('Missing MONGODB_URI. Pass it inline, e.g.:');
  console.error('  MONGODB_URI="mongodb+srv://..." node scripts/bootstrap-rajesh-admin.js');
  process.exit(1);
}

// --- Rajesh's details ------------------------------------------------
const EMAIL = 'garidekho@gmail.com';
const GOOGLE_UID = 'KignbP1Ccvd6X1hZT9BTTq1Obpq1';
const NAME = 'Rajesh Sarkar';
const GENDER = 'male';
const DOB = new Date('1998-07-03');
const AGE = Math.floor((Date.now() - DOB.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
// ----------------------------------------------------------------------

// Standalone script (not part of the Next.js build), so it connects with
// a minimal inline schema instead of importing "@/models/User" — that
// path alias only resolves inside Next's bundler. strict: false so this
// works regardless of exactly which fields the real schema has.
const userSchema = new mongoose.Schema({}, { strict: false });
const User = mongoose.models.User || mongoose.model('User', userSchema, 'users');

async function main() {
  await mongoose.connect(uri);

  let user = await User.findOne({ $or: [{ email: EMAIL }, { googleUid: GOOGLE_UID }] });

  if (user) {
    user.email = user.email || EMAIL;
    user.googleUid = user.googleUid || GOOGLE_UID;
    user.name = user.name || NAME;
    user.gender = user.gender || GENDER;
    user.age = user.age || AGE;
    user.isVerified = true;
    user.role = user.role && user.role !== 'pending' ? user.role : 'individual';
    user.isAdmin = true;
    user.adminRole = 'ceo';
    await user.save();
    console.log(`✅ Existing user found and promoted: ${user.name} (${user.email}) is now CEO admin.`);
  } else {
    user = await User.create({
      email: EMAIL,
      googleUid: GOOGLE_UID,
      name: NAME,
      gender: GENDER,
      age: AGE,
      isVerified: true,
      role: 'individual',
      isAdmin: true,
      adminRole: 'ceo',
      location: { type: 'Point', coordinates: [0, 0] },
    });
    console.log(`✅ New user created and set as CEO admin: ${user.name} (${user.email}).`);
  }

  console.log('Log in at /auth/login with the same Google account — you will land in the admin panel at /admin.');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
