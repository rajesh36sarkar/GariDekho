import { useEffect, useState, useCallback } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import api from '@/lib/api';

export default function AdminListings() {
  const [vehicles, setVehicles] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/listings', { params: { q, status, page } });
      setVehicles(data.vehicles);
      setPages(data.pages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [q, status, page]);

  useEffect(() => { fetchListings(); }, [fetchListings]);

  const runAction = async (id, action, extra = {}) => {
    setBusyId(id);
    try {
      const { data } = await api.patch(`/admin/listings/${id}`, { action, ...extra });
      setVehicles((prev) => prev.map((v) => (v._id === id ? data.vehicle : v)));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const removeListing = async (id) => {
    if (!confirm('Delete this listing permanently? This removes its photos from Cloudinary too.')) return;
    setBusyId(id);
    try {
      await api.delete(`/admin/listings/${id}`);
      setVehicles((prev) => prev.filter((v) => v._id !== id));
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed');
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
          placeholder="Search brand or model…"
          className="border rounded-lg p-2 flex-1 min-w-[200px]"
        />
        <select
          value={status}
          onChange={(e) => { setPage(1); setStatus(e.target.value); }}
          className="border rounded-lg p-2"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="sold">Sold</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {loading ? <Spinner /> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v) => (
            <div key={v._id} className="bg-white border rounded-lg overflow-hidden">
              <div className="relative h-36 bg-ink-100">
                {v.images?.[0] && <img src={v.images[0].url} className="w-full h-full object-cover" alt="" />}
                <div className="absolute top-2 left-2 flex gap-1">
                  <Badge type={v.status === 'active' ? 'default' : 'individual'}>{v.status}</Badge>
                  {v.isFeatured && <Badge type="featured">★ Featured</Badge>}
                </div>
              </div>
              <div className="p-3 space-y-1">
                <p className="font-medium text-sm">{v.brand} {v.model} ({v.year})</p>
                <p className="text-sm text-ink-600">₹{v.price?.toLocaleString()}</p>
                <p className="text-xs text-ink-400">{v.seller?.name || v.seller?.phoneNumber || 'Unknown seller'}</p>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    disabled={busyId === v._id}
                    onClick={() => runAction(v._id, v.isFeatured ? 'unfeature' : 'feature', { days: 7 })}
                    className="text-xs px-2 py-1 rounded border text-yellow-700 border-yellow-300"
                  >
                    {v.isFeatured ? 'Unfeature' : 'Feature (7d)'}
                  </button>
                  <select
                    value={v.status}
                    disabled={busyId === v._id}
                    onChange={(e) => runAction(v._id, 'set-status', { status: e.target.value })}
                    className="text-xs px-2 py-1 rounded border text-ink-700 border-ink-300"
                  >
                    <option value="active">active</option>
                    <option value="sold">sold</option>
                    <option value="inactive">inactive</option>
                  </select>
                  <button
                    disabled={busyId === v._id}
                    onClick={() => removeListing(v._id)}
                    className="text-xs px-2 py-1 rounded border text-red-700 border-red-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
          {vehicles.length === 0 && (
            <p className="text-center text-ink-400 col-span-full py-8">No listings match.</p>
          )}
        </div>
      )}

      {pages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 border rounded disabled:opacity-40">Prev</button>
          <span className="px-2 py-1 text-sm text-ink-500">Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 border rounded disabled:opacity-40">Next</button>
        </div>
      )}
    </AdminLayout>
  );
}
