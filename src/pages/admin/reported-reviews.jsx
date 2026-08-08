import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import api from '@/lib/api';

export default function ReportedReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/reported-reviews');
      setReviews(data.reviews);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReviews(); }, []);

  const act = async (id, action) => {
    if (action === 'delete' && !confirm('Delete this review permanently? This cannot be undone.')) return;
    setBusyId(id);
    try {
      await api.patch(`/admin/reported-reviews/${id}`, { action });
      setReviews((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="mb-4">
        <h2 className="text-lg font-bold">Reported reviews</h2>
        <p className="text-ink-500 text-sm">
          Reviews someone has flagged as fake or abusive land here — separate from the automatic low-rating
          queue (Flagged Sellers). Dismiss to keep a review up, or delete it if it&apos;s genuinely fake; deleting
          recalculates the seller&apos;s rating average and low-rating flag.
        </p>
      </div>

      {loading ? <Spinner /> : reviews.length === 0 ? (
        <div className="app-card p-8 text-center text-ink-400">No reported reviews right now.</div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r._id} className="app-card p-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="text-amber-500 text-sm">{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</span>
                  <span className="text-xs text-ink-400 ml-2">
                    by {r.rater?.name || 'Unknown'} · about {r.ratee?.name || 'Unknown'} ({r.ratee?.role})
                  </span>
                </div>
                <span className="text-xs font-semibold text-red-600">{r.reports.length} report{r.reports.length !== 1 ? 's' : ''}</span>
              </div>
              {r.comment && <p className="text-sm text-ink-700 mt-2">&quot;{r.comment}&quot;</p>}
              {r.sellerReply && (
                <p className="text-xs text-ink-500 mt-1 pl-3 border-l-2 border-ink-200">Seller replied: {r.sellerReply}</p>
              )}
              <div className="mt-2 space-y-1">
                {r.reports.map((rep, i) => (
                  <p key={i} className="text-xs text-ink-400">
                    Reported by {rep.reporter?.name || 'Unknown'}{rep.reason ? `: "${rep.reason}"` : ''}
                  </p>
                ))}
              </div>
              <div className="flex gap-2 mt-3">
                <Button onClick={() => act(r._id, 'dismiss')} disabled={busyId === r._id} variant="secondary" className="!py-1.5 !px-3 text-sm">
                  Dismiss (keep review)
                </Button>
                <Button onClick={() => act(r._id, 'delete')} disabled={busyId === r._id} variant="danger" className="!py-1.5 !px-3 text-sm">
                  Delete review
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
