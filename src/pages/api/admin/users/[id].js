import { authenticateAdminRole } from '@/middleware/adminAuth';
import dbConnect from '@/lib/mongodb';
import User from '@/models/User';
import { ADMIN_ROLES } from '@/lib/constants';

const CEO_ONLY_ACTIONS = ['make-admin', 'revoke-admin', 'set-admin-role'];

const handler = async (req, res) => {
  const { id } = req.query;
  await dbConnect();

  if (req.method === 'PATCH') {
    const { action } = req.body;
    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (target._id.toString() === req.user._id.toString() && ['ban', 'revoke-admin'].includes(action)) {
      return res.status(400).json({ error: "You can't ban or demote your own account" });
    }

    // Anything that touches another admin's account (granting/revoking
    // admin access, changing which portal they see, or banning them
    // outright) is CEO-only — that's the one power the spec reserves
    // exclusively for the CEO tier, even though Accounts can otherwise
    // ban regular users/dealers.
    const targetIsAdmin = target.isAdmin;
    const needsCeo = CEO_ONLY_ACTIONS.includes(action) || (action === 'ban' && targetIsAdmin);
    if (needsCeo && req.user.adminRole !== 'ceo') {
      return res.status(403).json({ error: 'Only the CEO account can manage admin accounts.' });
    }

    switch (action) {
      case 'ban':
        target.isBanned = true;
        break;
      case 'unban':
        target.isBanned = false;
        break;
      case 'make-dealer':
        target.role = 'dealer';
        break;
      case 'make-individual':
        target.role = 'individual';
        break;
      case 'grant-subscription': {
        // Manual grant — bridges the gap until Razorpay subscriptions cover
        // every case. Admin marks a dealer active after confirming payment
        // out-of-band (UPI/bank transfer), or as a goodwill/promo grant.
        // Grants a real tier (pro/pro_max), not the old flat "active" flag
        // — see lib/subscriptionTiers.js for what each tier means.
        const days = Number(req.body.days) || 30;
        const tier = req.body.tier;
        if (!['pro', 'pro_max'].includes(tier)) {
          return res.status(400).json({ error: 'tier must be "pro" or "pro_max"' });
        }
        target.role = 'dealer';
        target.subscription.tier = tier;
        target.subscription.billingCycle = req.body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
        target.subscription.status = 'active';
        target.subscription.expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        break;
      }
      case 'set-tier': {
        // The direct "Admin decides: Free Trial / Pro / Pro Max" control
        // — upgrade, downgrade, or move a dealer to any tier directly,
        // independent of whether a real payment happened. Distinct from
        // grant-subscription only in that it also allows setting 'trial'
        // (a real purchase can never BE a trial, so that endpoint
        // deliberately doesn't accept it) — e.g. restoring a trial for a
        // dealer who had technical issues, per the spec's "Extend Trial"
        // control.
        const tier = req.body.tier;
        if (!['trial', 'pro', 'pro_max'].includes(tier)) {
          return res.status(400).json({ error: 'tier must be "trial", "pro", or "pro_max"' });
        }
        const days = Number(req.body.days) || (tier === 'trial' ? 90 : 30);
        target.role = 'dealer';
        target.subscription.tier = tier;
        target.subscription.billingCycle = tier === 'trial' ? null : (req.body.billingCycle === 'yearly' ? 'yearly' : 'monthly');
        target.subscription.status = 'active';
        target.subscription.expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        if (tier === 'trial' && !target.subscription.trialStartedAt) {
          target.subscription.trialStartedAt = new Date();
        }
        break;
      }
      case 'revoke-subscription':
        target.subscription.tier = null;
        target.subscription.billingCycle = null;
        target.subscription.status = 'cancelled';
        target.subscription.expiresAt = null;
        break;
      case 'make-admin': {
        const role = req.body.adminRole;
        if (!ADMIN_ROLES.includes(role)) {
          return res.status(400).json({ error: `adminRole must be one of: ${ADMIN_ROLES.join(', ')}` });
        }
        target.isAdmin = true;
        target.adminRole = role;
        break;
      }
      case 'revoke-admin':
        target.isAdmin = false;
        target.adminRole = null;
        break;
      case 'set-admin-role': {
        const role = req.body.adminRole;
        if (!ADMIN_ROLES.includes(role)) {
          return res.status(400).json({ error: `adminRole must be one of: ${ADMIN_ROLES.join(', ')}` });
        }
        if (!target.isAdmin) return res.status(400).json({ error: 'That user is not an admin yet — use make-admin instead.' });
        target.adminRole = role;
        break;
      }
      default:
        return res.status(400).json({ error: 'Unknown action' });
    }

    await target.save();
    return res.json({ user: target });
  }

  res.status(405).end();
};

// 'accounts' tier handles user management day-to-day (bans, roles,
// subscriptions, the rating-flag queue); CEO-only actions are additionally
// gated above, inside the handler, since they depend on which action/target
// is involved rather than the route as a whole.
export default authenticateAdminRole(['accounts'])(handler);
