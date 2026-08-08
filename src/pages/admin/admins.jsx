import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { ADMIN_ROLES } from '@/lib/constants';

export default function AdminTeam() {
  const { user: viewer } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Promote-a-new-admin form
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [roleToGrant, setRoleToGrant] = useState('marketing');
  const [searching, setSearching] = useState(false);

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/users', { params: { isAdmin: 'true' } });
      setAdmins(data.users);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAdmins(); }, []);

  const runSearch = async () => {
    if (!searchQ.trim()) return;
    setSearching(true);
    try {
      const { data } = await api.get('/admin/users', { params: { q: searchQ } });
      setSearchResults(data.users.filter((u) => !u.isAdmin));
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  const grantAdmin = async (userId) => {
    setBusyId(userId);
    try {
      await api.patch(`/admin/users/${userId}`, { action: 'make-admin', adminRole: roleToGrant });
      setSearchResults((prev) => prev.filter((u) => u._id !== userId));
      fetchAdmins();
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const changeRole = async (userId, newRole) => {
    setBusyId(userId);
    try {
      const { data } = await api.patch(`/admin/users/${userId}`, { action: 'set-admin-role', adminRole: newRole });
      setAdmins((prev) => prev.map((u) => (u._id === userId ? data.user : u)));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const revokeAdmin = async (userId) => {
    if (!confirm("Remove this person's admin access entirely?")) return;
    setBusyId(userId);
    try {
      await api.patch(`/admin/users/${userId}`, { action: 'revoke-admin' });
      setAdmins((prev) => prev.filter((u) => u._id !== userId));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const blockAdmin = async (userId, isBanned) => {
    setBusyId(userId);
    try {
      const { data } = await api.patch(`/admin/users/${userId}`, { action: isBanned ? 'unban' : 'ban' });
      setAdmins((prev) => prev.map((u) => (u._id === userId ? data.user : u)));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <h2 className="text-lg font-bold mb-1">Admin team</h2>
      <p className="text-ink-500 text-sm mb-6">
        Only the CEO account can promote, demote, re-role, or block a fellow admin — that&apos;s enforced on the backend too, not just hidden here.
      </p>

      {/* Promote someone new */}
      <div className="app-card p-4 mb-8">
        <h3 className="font-semibold mb-3">Grant admin access</h3>
        <div className="flex flex-wrap gap-2 mb-3">
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder="Search by name, email, or phone…"
            className="border rounded-lg p-2 flex-1 min-w-[220px]"
          />
          <select value={roleToGrant} onChange={(e) => setRoleToGrant(e.target.value)} className="border rounded-lg p-2">
            {ADMIN_ROLES.filter((r) => r !== 'ceo').map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <Button variant="secondary" onClick={runSearch} disabled={searching}>Search</Button>
        </div>
        {searchResults.map((u) => (
          <div key={u._id} className="flex items-center justify-between py-2 border-t text-sm">
            <span>{u.name || '—'} <span className="text-ink-400">({u.email || u.phoneNumber})</span></span>
            <Button variant="accent" className="!py-1.5 !px-3 text-xs" disabled={busyId === u._id} onClick={() => grantAdmin(u._id)}>
              Make {roleToGrant}
            </Button>
          </div>
        ))}
        {searchQ && !searching && searchResults.length === 0 && (
          <p className="text-ink-400 text-sm mt-2">No matching non-admin users found.</p>
        )}
      </div>

      {/* Current admin team */}
      {loading ? <Spinner /> : (
        <div className="overflow-x-auto bg-white rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-ink-500">
              <tr>
                <th className="p-3">Admin</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a._id} className="border-t">
                  <td className="p-3">
                    <p className="font-medium">{a.name || '—'} {a._id === viewer?._id && <span className="text-ink-400 font-normal">(you)</span>}</p>
                    <p className="text-ink-500">{a.email || a.phoneNumber}</p>
                  </td>
                  <td className="p-3">
                    {a.adminRole === 'ceo' ? (
                      <Badge type="featured">CEO</Badge>
                    ) : (
                      <select
                        value={a.adminRole}
                        disabled={busyId === a._id}
                        onChange={(e) => changeRole(a._id, e.target.value)}
                        className="border rounded px-2 py-1 text-xs"
                      >
                        {ADMIN_ROLES.filter((r) => r !== 'ceo').map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    )}
                  </td>
                  <td className="p-3">
                    {a.isBanned ? <span className="text-red-600 font-medium">Blocked</span> : <span className="text-green-600">Active</span>}
                  </td>
                  <td className="p-3">
                    {a.adminRole !== 'ceo' && a._id !== viewer?._id && (
                      <div className="flex gap-2">
                        <button
                          disabled={busyId === a._id}
                          onClick={() => blockAdmin(a._id, a.isBanned)}
                          className={`text-xs px-2 py-1 rounded border ${a.isBanned ? 'text-green-700 border-green-300' : 'text-red-700 border-red-300'}`}
                        >
                          {a.isBanned ? 'Unblock' : 'Block'}
                        </button>
                        <button
                          disabled={busyId === a._id}
                          onClick={() => revokeAdmin(a._id)}
                          className="text-xs px-2 py-1 rounded border text-ink-700 border-ink-300"
                        >
                          Remove admin
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
