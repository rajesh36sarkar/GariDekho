/**
 * One-time bootstrap: grant admin access to a user by email or phone number.
 *
 * There is deliberately no signup flow that creates an admin — the first
 * admin has to be set from the database directly, then every admin after
 * that can be promoted (and assigned a role) from the Admin > Admin Team
 * panel in the app (CEO-only).
 *
 * Usage:
 *   MONGODB_URI="mongodb+srv://..." node scripts/make-admin.js someone@example.com
 *   MONGODB_URI="mongodb+srv://..." node scripts/make-admin.js +919876543210
 *   MONGODB_URI="mongodb+srv://..." node scripts/make-admin.js someone@example.com marketing
 *
 * The role argument is optional and defaults to "ceo" — this script is
 * normally only ever run once, to bootstrap the owner's own account, since
 * every admin after that is created from the CEO's in-app Admin Team panel.
 * Valid roles: ceo, marketing, accounts.
 *
 * This is a standalone script (not part of the Next.js build), so it
 * connects with a minimal inline schema instead of importing the app's
 * "@/models/User" — that path alias only resolves inside Next's bundler.
 */
const mongoose = require('mongoose');

const identifier = process.argv[2];
const role = process.argv[3] || 'ceo';
const uri = process.env.MONGODB_URI;
const VALID_ROLES = ['ceo', 'marketing', 'accounts'];

if (!identifier) {
  console.error('Usage: MONGODB_URI="..." node scripts/make-admin.js <email-or-phone> [ceo|marketing|accounts]');
  process.exit(1);
}
if (!VALID_ROLES.includes(role)) {
  console.error(`Invalid role "${role}". Must be one of: ${VALID_ROLES.join(', ')}`);
  process.exit(1);
}
if (!uri) {
  console.error('Missing MONGODB_URI. Pass it inline or export it first.');
  process.exit(1);
}

const userSchema = new mongoose.Schema({}, { strict: false });
const User = mongoose.models.User || mongoose.model('User', userSchema, 'users');

async function main() {
  await mongoose.connect(uri);

  const isEmail = identifier.includes('@');
  const query = isEmail ? { email: identifier } : { phoneNumber: identifier };
  const user = await User.findOne(query);

  if (!user) {
    console.error(`No user found with ${isEmail ? 'email' : 'phone'} "${identifier}". Sign up in the app first, then re-run this.`);
    process.exit(1);
  }

  user.isAdmin = true;
  user.adminRole = role;
  await user.save();
  console.log(`✅ ${user.name || identifier} is now an admin (role: ${role}). Visit /admin after logging in.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
