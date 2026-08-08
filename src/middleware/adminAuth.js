import { authenticate } from '@/middleware/auth';

// --- 3-tier admin RBAC -----------------------------------------------
//
// Every staff account has isAdmin=true plus an adminRole of 'ceo',
// 'marketing', or 'accounts' (see models/User.js). Permissions:
//
//   ceo       - everything below, PLUS managing the admin team itself
//               (promote/demote/block a fellow admin — see
//               /api/admin/admins). This is the one thing marketing/accounts
//               can never do, by design.
//   marketing - listings moderation, featured listings, priority-boost
//               ("Bump to Top") campaigns. Not users, not payments.
//   accounts  - user management (ban/unban/role/subscription grants),
//               the flagged-sellers/ratings queue, the payments ledger,
//               and AI-chat demand analytics. Not listings, not priority
//               posts, not the admin team.
//
// authenticateAdmin() (unchanged, existing behaviour) just requires "any
// admin" — used by the shared /api/admin/stats overview. Use
// authenticateAdminRole([...]) wherever a route should be restricted to
// specific portals.

export const authenticateAdmin = (handler) =>
  authenticate(async (req, res) => {
    if (req.user.isBanned) {
      return res.status(403).json({ error: 'Account suspended' });
    }
    if (!req.user.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    return handler(req, res);
  });

/**
 * @param {Array<'ceo'|'marketing'|'accounts'>} allowedRoles - 'ceo' is
 *   always implicitly allowed regardless of what's listed, since it's a
 *   superset of the other two.
 */
export const authenticateAdminRole = (allowedRoles) => (handler) =>
  authenticateAdmin(async (req, res) => {
    if (req.user.adminRole === 'ceo' || allowedRoles.includes(req.user.adminRole)) {
      return handler(req, res);
    }
    return res.status(403).json({ error: 'Your admin account does not have access to this section.' });
  });
