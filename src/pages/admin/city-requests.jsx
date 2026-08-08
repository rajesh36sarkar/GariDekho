import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import api from '@/lib/api';

const STATUS_BADGE = { new: 'featured', contacted: 'default', resolved: 'individual', convertedToActive: 'dealer' };
const STATUS_LABEL = { new: 'New', contacted: 'Contacted', resolved: 'Resolved', convertedToActive: 'City activated' };

export default function CityRequests() {
  const [requests, setRequests] = useState([]);
  const [cityCounts, setCityCounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/city-requests', { params: statusFilter ? { status: statusFilter } : {} });
      setRequests(data.requests);
      setCityCounts(data.cityCounts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRequests(); }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const mark = async (id, status) => {
    setBusyId(id);
    try {
      await api.patch(`/admin/city-requests/${id}`, { action: 'mark', status });
      fetchRequests();
    } catch (err) {
      alert(err.response?.data?.error || 'Could not update this request.');
    } finally {
      setBusyId(null);
    }
  };

  const activate = async (req) => {
    if (!confirm(`Activate "${req.requestedCity}" as a live service area? This also resolves every other pending request for the same city.`)) return;
    setBusyId(req._id);
    try {
      await api.patch(`/admin/city-requests/${req._id}`, { action: 'activate' });
      fetchRequests();
    } catch (err) {
      alert(err.response?.data?.error || 'Could not activate this city.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="mb-4">
        <h2 className="text-lg font-bold">City requests</h2>
        <p className="text-ink-500 text-sm">
          Leads from the &quot;not available in your area yet&quot; screen. The city with the most requests
          below is your best data-backed answer to &quot;where do we expand next&quot; — no guessing needed.
        </p>
      </div>

      {cityCounts.length > 0 && (
        <div className="app-card p-4 mb-6">
          <h3 className="text-sm font-bold text-ink-700 mb-2">Most requested</h3>
          <div className="flex flex-wrap gap-2">
            {cityCounts.slice(0, 10).map(({ city, count }) => (
              <span key={city} className="text-xs bg-ink-50 border border-ink-200 rounded-full px-3 py-1">
                <span className="font-semibold">{city}</span> · {count}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2 mb-4">
        {['', 'new', 'contacted', 'resolved', 'convertedToActive'].map((s) => (
          <button
            key={s || 'all'}
            onClick={() => setStatusFilter(s)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${
              statusFilter === s ? 'bg-brand-700 text-white border-brand-700' : 'bg-white text-ink-600 border-ink-200'
            }`}
          >
            {s ? STATUS_LABEL[s] : 'All'}
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : requests.length === 0 ? (
        <div className="app-card p-8 text-center text-ink-400">No requests here yet.</div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-ink-500">
              <tr>
                <th className="p-3">City</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Message</th>
                <th className="p-3">Status</th>
                <th className="p-3">Requested</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r._id} className="border-t align-top">
                  <td className="p-3 font-medium">{r.requestedCity}</td>
                  <td className="p-3 text-ink-600">
                    {r.contactName}<br />
                    <span className="text-ink-400">{r.contactPhone || r.contactEmail || '—'}</span>
                  </td>
                  <td className="p-3 text-ink-500 max-w-xs truncate">{r.message || '—'}</td>
                  <td className="p-3"><Badge type={STATUS_BADGE[r.status]}>{STATUS_LABEL[r.status]}</Badge></td>
                  <td className="p-3 text-ink-500">{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td className="p-3">
                    <div className="flex gap-2 flex-wrap">
                      {r.status === 'new' && (
                        <button disabled={busyId === r._id} onClick={() => mark(r._id, 'contacted')} className="text-brand-700 text-xs font-semibold hover:underline">Mark contacted</button>
                      )}
                      {r.status !== 'resolved' && r.status !== 'convertedToActive' && (
                        <button disabled={busyId === r._id} onClick={() => mark(r._id, 'resolved')} className="text-ink-600 text-xs font-semibold hover:underline">Mark resolved</button>
                      )}
                      {r.status !== 'convertedToActive' && (
                        <button disabled={busyId === r._id} onClick={() => activate(r)} className="text-emerald-700 text-xs font-semibold hover:underline">Activate this city</button>
                      )}
                    </div>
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
