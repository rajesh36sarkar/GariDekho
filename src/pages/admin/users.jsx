import { useEffect, useState, useCallback } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { ADMIN_ROLES } from '@/lib/constants';
import RatingDisplay from '@/components/rating/RatingDisplay';

export default function AdminUsers() {
  const { user: viewer } = useAuth();
  const isCeo = viewer?.adminRole === 'ceo';
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [roleToGrant, setRoleToGrant] = useState({}); // { [userId]: 'marketing' }
  const [tierToGrant, setTierToGrant] = useState({}); // { [userId]: 'pro' }

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/users', { params: { q, role, page } });
      setUsers(data.users);
      setPages(data.pages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [q, role, page]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const runAction = async (id, action, extra = {}) => {
    setBusyId(id);
    try {
      const { data } = await api.patch(`/admin/users/${id}`, { action, ...extra });
      setUsers((prev) => prev.map((u) => (u._id === id ? data.user : u)));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-wrap gap-3 mb-4">
        <input
          value={q}
          onChange={(e) => { setPage(1); setQ(e.target.value); }}
          placeholder="Search name, email or phone…"
          className="border rounded-lg p-2 flex-1 min-w-[200px]"
        />
        <select
          value={role}
          onChange={(e) => { setPage(1); setRole(e.target.value); }}
          className="border rounded-lg p-2"
        >
          <option value="">All roles</option>
          <option value="individual">Individual</option>
          <option value="dealer">Dealer</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      {loading ? <Spinner /> : (
        <div className="overflow-x-auto bg-white rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-ink-500">
              <tr>
                <th className="p-3">User</th>
                <th className="p-3">Role</th>
                <th className="p-3">Rating</th>
                <th className="p-3">Subscription</th>
                <th className="p-3">Status</th>
                <th className="p-3">Joined</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-t align-top">
                  <td className="p-3">
                    <p className="font-medium">{u.name || '—'}</p>
                    <p className="text-ink-500">{u.email || u.phoneNumber}</p>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-col gap-1 items-start">
                      <Badge type={u.role === 'dealer' ? 'dealer' : 'individual'}>{u.role}</Badge>
                      {u.isAdmin && <Badge type="featured">admin</Badge>}
                    </div>
                  </td>
                  <td className="p-3">
                    <div className={u.isFlaggedForRating ? 'ring-1 ring-red-200 rounded px-1.5 py-0.5 inline-block' : ''}>
                      <RatingDisplay average={u.ratingSummary?.average} count={u.ratingSummary?.count} size="xs" />
                    </div>
                  </td>
                  <td className="p-3">
                    {u.subscription?.status === 'active'
                      ? `${u.subscription.tier || '—'} · till ${u.subscription.expiresAt ? new Date(u.subscription.expiresAt).toLocaleDateString() : '—'}`
                      : 'inactive'}
                  </td>
                  <td className="p-3">
                    {u.isBanned ? <span className="text-red-600 font-medium">Banned</span> : <span className="text-green-600">OK</span>}
                  </td>
                  <td className="p-3 text-ink-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={busyId === u._id}
                        onClick={() => runAction(u._id, u.isBanned ? 'unban' : 'ban')}
                        className={`text-xs px-2 py-1 rounded border ${u.isBanned ? 'text-green-700 border-green-300' : 'text-red-700 border-red-300'}`}
                      >
                        {u.isBanned ? 'Unban' : 'Ban'}
                      </button>

                      <div className="flex items-center gap-1">
                        <select
                          value={tierToGrant[u._id] || u.subscription?.tier || 'pro'}
                          onChange={(e) => setTierToGrant((prev) => ({ ...prev, [u._id]: e.target.value }))}
                          className="text-xs border rounded px-1 py-1"
                        >
                          <option value="trial">Free Trial</option>
                          <option value="pro">Pro</option>
                          <option value="pro_max">Pro Max</option>
                        </select>
                        <button
                          disabled={busyId === u._id}
                          onClick={() => runAction(u._id, 'set-tier', { tier: tierToGrant[u._id] || u.subscription?.tier || 'pro' })}
                          className="text-xs px-2 py-1 rounded border text-brand-700 border-brand-300"
                        >
                          Set tier
                        </button>
                      </div>
                      {u.role === 'dealer' && u.subscription?.status === 'active' && (
                        <button
                          disabled={busyId === u._id}
                          onClick={() => runAction(u._id, 'revoke-subscription')}
                          className="text-xs px-2 py-1 rounded border text-ink-700 border-ink-300"
                        >
                          Revoke sub
                        </button>
                      )}
                      {u.role === 'dealer' && (
                        <button
                          disabled={busyId === u._id}
                          onClick={() => runAction(u._id, 'make-individual')}
                          className="text-xs px-2 py-1 rounded border text-ink-700 border-ink-300"
                        >
                          Make individual
                        </button>
                      )}

                      {isCeo && (
                        u.isAdmin ? (
                          <div className="flex items-center gap-1">
                            <select
                              value={roleToGrant[u._id] || u.adminRole || 'marketing'}
                              onChange={(e) => setRoleToGrant((prev) => ({ ...prev, [u._id]: e.target.value }))}
                              className="text-xs border rounded px-1 py-1"
                            >
                              {ADMIN_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                            </select>
                            <button
                              disabled={busyId === u._id}
                              onClick={() => runAction(u._id, 'set-admin-role', { adminRole: roleToGrant[u._id] || u.adminRole || 'marketing' })}
                              className="text-xs px-2 py-1 rounded border text-brand-700 border-brand-300"
                            >
                              Update role
                            </button>
                            <button
                              disabled={busyId === u._id}
                              onClick={() => runAction(u._id, 'revoke-admin')}
                              className="text-xs px-2 py-1 rounded border text-red-700 border-red-300"
                            >
                              Revoke admin
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <select
                              value={roleToGrant[u._id] || 'marketing'}
                              onChange={(e) => setRoleToGrant((prev) => ({ ...prev, [u._id]: e.target.value }))}
                              className="text-xs border rounded px-1 py-1"
                            >
                              {ADMIN_ROLES.filter((r) => r !== 'ceo').map((r) => <option key={r} value={r}>{r}</option>)}
                            </select>
                            <button
                              disabled={busyId === u._id}
                              onClick={() => runAction(u._id, 'make-admin', { adminRole: roleToGrant[u._id] || 'marketing' })}
                              className="text-xs px-2 py-1 rounded border text-purple-700 border-purple-300"
                            >
                              Make admin
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan={7} className="p-6 text-center text-ink-400">No users match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 border rounded disabled:opacity-40">Prev</button>
          <span className="px-2 py-1 text-sm text-ink-500">Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 border rounded disabled:opacity-40">Next</button>
        </div>
      )}
    </AdminLayout>
  );
}
