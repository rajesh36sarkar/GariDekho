import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import RatingDisplay from '@/components/rating/RatingDisplay';

export default function FlaggedSellers() {
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchFlagged = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/flagged-sellers');
      setSellers(data.sellers);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFlagged(); }, []);

  const block = async (id) => {
    if (!confirm('Block this seller? They will no longer be able to log in or post listings.')) return;
    setBusyId(id);
    try {
      await api.patch(`/admin/users/${id}`, { action: 'ban' });
      setSellers((prev) => prev.filter((s) => s._id !== id));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="mb-4">
        <h2 className="text-lg font-bold">Flagged sellers</h2>
        <p className="text-ink-500 text-sm">
          Sellers with an average rating below 3★ (from at least 3 ratings) land here automatically.
          The usual flow: reach out (call/WhatsApp) and give them a chance to improve — if they don&apos;t, block them below.
        </p>
      </div>

      {loading ? <Spinner /> : sellers.length === 0 ? (
        <div className="app-card p-8 text-center text-ink-400">No flagged sellers right now — nice.</div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-ink-500">
              <tr>
                <th className="p-3">Seller</th>
                <th className="p-3">Rating</th>
                <th className="p-3">Contact</th>
                <th className="p-3">On platform since</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {sellers.map((s) => (
                <tr key={s._id} className="border-t">
                  <td className="p-3 font-medium">{s.name || '—'} <span className="text-ink-400 font-normal">({s.role})</span></td>
                  <td className="p-3"><RatingDisplay average={s.ratingSummary.average} count={s.ratingSummary.count} size="xs" /></td>
                  <td className="p-3 text-ink-600">{s.phoneNumber || s.email || '—'}</td>
                  <td className="p-3 text-ink-500">{new Date(s.createdAt).toLocaleDateString()}</td>
                  <td className="p-3">
                    <Button variant="danger" className="!py-1.5 !px-3 text-xs" disabled={busyId === s._id} onClick={() => block(s._id)}>
                      Block seller
                    </Button>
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
