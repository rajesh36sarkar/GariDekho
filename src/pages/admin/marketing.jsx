import { useEffect, useState, useCallback } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import api from '@/lib/api';
import { PRIORITY_POST } from '@/lib/constants';

function StatCard({ label, value }) {
  return (
    <div className="app-card p-4">
      <p className="text-xs uppercase tracking-wide text-ink-400 font-semibold">{label}</p>
      <p className="text-2xl font-extrabold text-ink-900 mt-1">{value}</p>
    </div>
  );
}

export default function AdminMarketing() {
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState('');
  const [showFeaturedOnly, setShowFeaturedOnly] = useState(true);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/listings', { params: { q, featured: showFeaturedOnly ? 'true' : '' } });
      setVehicles(data.vehicles);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [q, showFeaturedOnly]);

  useEffect(() => { api.get('/admin/stats').then(({ data }) => setStats(data)).catch(console.error); }, []);
  useEffect(() => { fetchListings(); }, [fetchListings]);

  const runAction = async (id, action, extra = {}) => {
    setBusyId(id);
    try {
      const { data } = await api.patch(`/admin/listings/${id}`, { action, ...extra });
      setVehicles((prev) => showFeaturedOnly && action === 'unfeature'
        ? prev.filter((v) => v._id !== id)
        : prev.map((v) => (v._id === id ? data.vehicle : v)));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="mb-6">
        <h2 className="text-lg font-bold">Marketing — Bump to Top campaigns</h2>
        <p className="text-ink-500 text-sm">
          Sellers can buy a {PRIORITY_POST.days}-day priority boost for ₹{PRIORITY_POST.amount} (see /api/payments/razorpay).
          You can also grant one manually below — e.g. as a launch promo for a new district.
        </p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
          <StatCard label="Active boosts right now" value={stats.listings.activePriorityBoosts} />
          <StatCard label="Featured listings" value={stats.listings.featured} />
          <StatCard label="Total active listings" value={stats.listings.active} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search brand or model to boost…"
          className="border rounded-lg p-2 flex-1 min-w-[220px]"
        />
        <label className="flex items-center gap-2 text-sm text-ink-600">
          <input type="checkbox" checked={showFeaturedOnly} onChange={(e) => setShowFeaturedOnly(e.target.checked)} />
          Show only currently boosted
        </label>
      </div>

      {loading ? <Spinner /> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v) => (
            <div key={v._id} className="bg-white border rounded-lg overflow-hidden">
              <div className="relative h-36 bg-ink-100">
                {v.images?.[0] && <img src={v.images[0].url} className="w-full h-full object-cover" alt="" />}
                {v.isFeatured && (
                  <div className="absolute top-2 left-2">
                    <Badge type="featured">★ Boosted{v.featuredUntil ? ` · till ${new Date(v.featuredUntil).toLocaleDateString()}` : ''}</Badge>
                  </div>
                )}
              </div>
              <div className="p-3 space-y-1">
                <p className="font-medium text-sm">{v.brand} {v.model} ({v.year})</p>
                <p className="text-sm text-ink-600">₹{v.price?.toLocaleString()} · {v.district || 'No district set'}</p>
                <p className="text-xs text-ink-400">{v.seller?.name || v.seller?.phoneNumber || 'Unknown seller'}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    disabled={busyId === v._id}
                    onClick={() => runAction(v._id, v.isFeatured ? 'unfeature' : 'feature', { days: PRIORITY_POST.days })}
                    className="text-xs px-2 py-1 rounded border text-yellow-700 border-yellow-300"
                  >
                    {v.isFeatured ? 'Remove boost' : `Boost (${PRIORITY_POST.days}d)`}
                  </button>
                </div>
              </div>
            </div>
          ))}
          {vehicles.length === 0 && (
            <p className="text-center text-ink-400 col-span-full py-8">
              {showFeaturedOnly ? 'Nothing is currently boosted.' : 'No listings match.'}
            </p>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
