import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import { useCompare } from '@/context/CompareContext';
import RatingDisplay from '@/components/rating/RatingDisplay';

// Reads ?ids=a,b,c from the URL (set by CompareBar) rather than solely
// from CompareContext, so a compare link can be shared/bookmarked and
// still work even if the visitor's own selection state is empty — the
// URL is the source of truth for what THIS PAGE shows; context is only
// used for the remove/clear actions that need to update the shared
// selection too.
export default function ComparePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { remove, clear } = useCompare();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  const idsParam = typeof router.query.ids === 'string' ? router.query.ids : '';
  const ids = idsParam.split(',').filter(Boolean);

  useEffect(() => {
    if (!router.isReady) return;
    if (ids.length === 0) {
      setVehicles([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    // No bulk "fetch several listings by id" endpoint exists yet, and at
    // a 3-vehicle cap this is cheap enough not to need one — Promise.all
    // over the existing single-listing GET keeps this page simple. If a
    // future feature needs bulk fetches at real scale, add a proper
    // `?ids=` batch route then rather than pre-building one for 3 items.
    Promise.all(
      ids.map((id) => api.get(`/listings/${id}`).then((r) => r.data).catch(() => null))
    ).then((results) => {
      setVehicles(results.filter(Boolean));
      setLoading(false);
    });
  }, [router.isReady, idsParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRemove = (id) => {
    remove(id);
    const remaining = ids.filter((x) => x !== id);
    if (remaining.length === 0) router.push('/');
    else router.replace(`/compare?ids=${remaining.join(',')}`);
  };

  if (loading) return <Spinner />;

  if (vehicles.length < 2) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center">
        <div className="text-4xl mb-3">⚖️</div>
        <p className="text-ink-500 mb-4">{t('needTwoToCompare')}</p>
        <Link href="/" className="text-brand-700 font-semibold hover:underline">{t('browseVehicles')}</Link>
      </div>
    );
  }

  const rows = [
    { key: 'price', label: t('price'), render: (v) => `₹${v.price?.toLocaleString('en-IN')}` },
    { key: 'year', label: t('yearOfManufacture'), render: (v) => v.year || '—' },
    { key: 'kmsDriven', label: t('kmsDriven'), render: (v) => `${v.kmsDriven?.toLocaleString('en-IN') ?? '—'} ${t('km')}` },
    { key: 'vehicleType', label: t('vehicleType'), render: (v) => t(v.vehicleType) },
    { key: 'district', label: t('district'), render: (v) => v.district || '—' },
    {
      key: 'seller',
      label: t('seller'),
      render: (v) => (v.seller?.role === 'dealer' && v.seller?.subscription?.status === 'active') ? t('dealerBadge') : t('individualBadge'),
    },
    {
      key: 'rating',
      label: t('sellerRating'),
      render: (v) => <RatingDisplay average={v.seller?.ratingSummary?.average} count={v.seller?.ratingSummary?.count} size="xs" />,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">{t('compareVehicles')}</h1>
        <button
          onClick={() => { clear(); router.push('/'); }}
          className="text-sm text-ink-500 hover:text-ink-700 underline underline-offset-2"
        >
          {t('clearAll')}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[560px]">
          <thead>
            <tr>
              <th className="w-32"></th>
              {vehicles.map((v) => (
                <th key={v._id} className="p-2 align-top">
                  <div className="app-card p-2 relative">
                    <button
                      onClick={() => handleRemove(v._id)}
                      aria-label={t('remove')}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 text-ink-500 hover:text-red-600 flex items-center justify-center text-sm shadow-sm z-10"
                    >
                      ✕
                    </button>
                    <Link href={`/listing/${v._id}`}>
                      {v.images?.[0] ? (
                        <div className="relative w-full h-32 rounded-lg overflow-hidden">
                          <Image src={v.images[0].url} alt={v.brand} fill className="object-cover" sizes="33vw" />
                        </div>
                      ) : (
                        <div className="w-full h-32 bg-ink-100 rounded-lg flex items-center justify-center text-2xl">🚘</div>
                      )}
                      <p className="font-semibold text-sm mt-2 text-ink-900 hover:text-brand-700 transition">
                        {v.brand} {v.model}
                      </p>
                    </Link>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-ink-100">
                <td className="p-3 text-sm font-medium text-ink-500 align-top">{row.label}</td>
                {vehicles.map((v) => (
                  <td key={v._id} className="p-3 text-sm text-ink-900 align-top">{row.render(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
