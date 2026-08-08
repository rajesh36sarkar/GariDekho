import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

function StatCard({ label, value, tone = 'default' }) {
  const tones = {
    default: 'bg-white',
    green: 'bg-green-50 border-green-200',
    yellow: 'bg-yellow-50 border-yellow-200',
    red: 'bg-red-50 border-red-200',
  };
  return (
    <div className={`rounded-lg border p-4 ${tones[tone]}`}>
      <p className="text-2xl font-bold">{value ?? '—'}</p>
      <p className="text-sm text-ink-500">{label}</p>
    </div>
  );
}

export default function AdminOverview() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats')
      .then(({ data }) => setStats(data))
      .catch((err) => setError(err.response?.data?.error || 'Failed to load stats'))
      .finally(() => setLoading(false));
  }, []);

  const isCeo = user?.adminRole === 'ceo';
  const showUsers = isCeo || user?.adminRole === 'accounts';
  const showListings = isCeo || user?.adminRole === 'marketing';
  const showRevenueAndAi = isCeo || user?.adminRole === 'accounts';

  return (
    <AdminLayout>
      {loading ? (
        <Spinner />
      ) : error ? (
        <p className="text-red-600">{error}</p>
      ) : (
        <div className="space-y-8">
          {showUsers && (
            <section>
              <h2 className="font-semibold text-ink-700 mb-3">Users</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <StatCard label="Total users" value={stats.users.total} />
                <StatCard label="Individuals" value={stats.users.individuals} />
                <StatCard label="Dealers" value={stats.users.dealers} />
                <StatCard label="Active dealer subs" value={stats.users.activeDealerSubs} tone="green" />
                <StatCard label="New this week" value={stats.users.newThisWeek} />
                <StatCard label="Banned" value={stats.users.banned} tone="red" />
                <StatCard label="Flagged for rating" value={stats.users.flaggedForRating} tone={stats.users.flaggedForRating > 0 ? 'yellow' : 'default'} />
              </div>
            </section>
          )}
          {showListings && (
            <section>
              <h2 className="font-semibold text-ink-700 mb-3">Listings</h2>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <StatCard label="Total listings" value={stats.listings.total} />
                <StatCard label="Active" value={stats.listings.active} tone="green" />
                <StatCard label="Featured" value={stats.listings.featured} tone="yellow" />
                <StatCard label="Active boosts" value={stats.listings.activePriorityBoosts} tone="yellow" />
                <StatCard label="Sold" value={stats.listings.sold} />
              </div>
            </section>
          )}
          {showRevenueAndAi && (
            <section>
              <h2 className="font-semibold text-ink-700 mb-3">Revenue &amp; AI assistant</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatCard label="Revenue (30d)" value={`₹${stats.revenue.last30DaysRupees.toLocaleString('en-IN')}`} tone="green" />
                <StatCard label="Payments (30d)" value={stats.revenue.last30DaysCount} />
                <StatCard label="Pending payments" value={stats.revenue.pendingPayments} tone={stats.revenue.pendingPayments > 0 ? 'yellow' : 'default'} />
                <StatCard label="AI chats (30d)" value={stats.ai.chatsLast30Days} />
              </div>
            </section>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
