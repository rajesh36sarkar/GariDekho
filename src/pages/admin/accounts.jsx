import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import api from '@/lib/api';

function StatCard({ label, value }) {
  return (
    <div className="app-card p-4">
      <p className="text-xs uppercase tracking-wide text-ink-400 font-semibold">{label}</p>
      <p className="text-2xl font-extrabold text-ink-900 mt-1">{value}</p>
    </div>
  );
}

export default function AdminAccounts() {
  const [payments, setPayments] = useState(null);
  const [insights, setInsights] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/admin/payments', { params: { status: statusFilter } }),
      api.get('/admin/chat-insights'),
    ]).then(([p, i]) => {
      setPayments(p.data);
      setInsights(i.data);
    }).catch(console.error).finally(() => setLoading(false));
  }, [statusFilter]);

  if (loading && !payments) return <AdminLayout><Spinner /></AdminLayout>;

  return (
    <AdminLayout>
      <h2 className="text-lg font-bold mb-4">Accounts &amp; Management</h2>

      {/* Revenue */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
        {payments?.revenueByType.map((r) => (
          <StatCard key={r.type} label={r.type.replace('_', ' ')} value={`₹${r.totalRupees.toLocaleString('en-IN')} (${r.count})`} />
        ))}
        {(!payments?.revenueByType || payments.revenueByType.length === 0) && (
          <StatCard label="Revenue (all time)" value="₹0 yet" />
        )}
      </div>

      {/* Payments ledger */}
      <div className="mb-10">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">Payments ledger</h3>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-lg p-2 text-sm">
            <option value="">All statuses</option>
            <option value="success">Success</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <div className="overflow-x-auto bg-white rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-ink-500">
              <tr>
                <th className="p-3">User</th>
                <th className="p-3">Type</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Status</th>
                <th className="p-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {payments?.payments.map((p) => (
                <tr key={p._id} className="border-t">
                  <td className="p-3">{p.user?.name || p.user?.email || p.user?.phoneNumber || '—'}</td>
                  <td className="p-3">{p.type.replace('_', ' ')}{p.listing ? ` — ${p.listing.brand} ${p.listing.model}` : ''}</td>
                  <td className="p-3">₹{p.amount}</td>
                  <td className="p-3">
                    <span className={p.status === 'success' ? 'text-green-600' : p.status === 'failed' ? 'text-red-600' : 'text-yellow-600'}>
                      {p.status}
                    </span>
                  </td>
                  <td className="p-3 text-ink-500">{new Date(p.createdAt).toLocaleString()}</td>
                </tr>
              ))}
              {(!payments?.payments || payments.payments.length === 0) && (
                <tr><td colSpan={5} className="p-6 text-center text-ink-400">No payments yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI chat insights */}
      <div>
        <h3 className="font-semibold mb-1">AI assistant demand insights (last {insights?.windowDays || 30} days)</h3>
        <p className="text-ink-500 text-sm mb-3">What buyers are actually asking the AI chat for — useful for deciding which districts/brands to push marketing toward.</p>
        {insights && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="app-card p-4">
              <p className="text-xs uppercase tracking-wide text-ink-400 font-semibold mb-2">Total chats</p>
              <p className="text-xl font-bold">{insights.totals.totalChats}</p>
              <p className="text-xs text-ink-400 mt-1">{insights.totals.zeroResultChats} found zero matching listings</p>
            </div>
            <div className="app-card p-4">
              <p className="text-xs uppercase tracking-wide text-ink-400 font-semibold mb-2">Top brands asked about</p>
              {insights.topBrandsAsked.length === 0 && <p className="text-ink-400 text-sm">Not enough data yet</p>}
              {insights.topBrandsAsked.map((b) => (
                <div key={b.brand} className="flex justify-between text-sm py-0.5">
                  <span>{b.brand}</span><span className="text-ink-500">{b.count}</span>
                </div>
              ))}
            </div>
            <div className="app-card p-4">
              <p className="text-xs uppercase tracking-wide text-ink-400 font-semibold mb-2">Top districts asked about</p>
              {insights.topDistrictsAsked.length === 0 && <p className="text-ink-400 text-sm">Not enough data yet</p>}
              {insights.topDistrictsAsked.map((d) => (
                <div key={d.district} className="flex justify-between text-sm py-0.5">
                  <span>{d.district}</span><span className="text-ink-500">{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
