import { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import api from '@/lib/api';

export default function DuplicateListings() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchListings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/duplicate-listings');
      setListings(data.listings);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchListings(); }, []);

  const act = async (id, action) => {
    if (action === 'delete' && !confirm('Delete this flagged listing permanently? This cannot be undone.')) return;
    setBusyId(id);
    try {
      await api.patch(`/admin/duplicate-listings/${id}`, { action });
      setListings((prev) => prev.filter((l) => l._id !== id));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="mb-4">
        <h2 className="text-lg font-bold">Possible duplicate listings</h2>
        <p className="text-ink-500 text-sm">
          Same seller, same brand/model/year, price within 3% of one of their other active listings —
          flagged automatically at posting time. Dismiss if it&apos;s a genuine relist; delete if it&apos;s a real
          duplicate (only the newer, flagged listing is removed).
        </p>
      </div>

      {loading ? <Spinner /> : listings.length === 0 ? (
        <div className="app-card p-8 text-center text-ink-400">No flagged duplicates right now.</div>
      ) : (
        <div className="space-y-3">
          {listings.map((l) => (
            <div key={l._id} className="app-card p-4">
              <p className="text-xs text-ink-400 mb-2">
                Seller: {l.seller?.name || 'Unknown'} ({l.seller?.role}) · {l.seller?.phoneNumber}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="border rounded-lg p-2">
                  <p className="text-xs font-semibold text-amber-600 mb-1">Flagged (new)</p>
                  <Link href={`/listing/${l._id}`} className="text-sm font-medium hover:underline">
                    {l.brand} {l.model} ({l.year})
                  </Link>
                  <p className="text-sm text-ink-600">₹{l.price?.toLocaleString('en-IN')}</p>
                  <p className="text-xs text-ink-400">{new Date(l.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="border rounded-lg p-2">
                  <p className="text-xs font-semibold text-ink-500 mb-1">Matches existing</p>
                  {l.possibleDuplicateOf ? (
                    <>
                      <Link href={`/listing/${l.possibleDuplicateOf._id}`} className="text-sm font-medium hover:underline">
                        {l.possibleDuplicateOf.brand} {l.possibleDuplicateOf.model} ({l.possibleDuplicateOf.year})
                      </Link>
                      <p className="text-sm text-ink-600">₹{l.possibleDuplicateOf.price?.toLocaleString('en-IN')}</p>
                      <p className="text-xs text-ink-400">{l.possibleDuplicateOf.status} · {new Date(l.possibleDuplicateOf.createdAt).toLocaleDateString()}</p>
                    </>
                  ) : (
                    <p className="text-xs text-ink-400">Original listing no longer exists</p>
                  )}
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <Button onClick={() => act(l._id, 'dismiss')} disabled={busyId === l._id} variant="secondary" className="!py-1.5 !px-3 text-sm">
                  Dismiss (not a duplicate)
                </Button>
                <Button onClick={() => act(l._id, 'delete')} disabled={busyId === l._id} variant="danger" className="!py-1.5 !px-3 text-sm">
                  Delete flagged listing
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
