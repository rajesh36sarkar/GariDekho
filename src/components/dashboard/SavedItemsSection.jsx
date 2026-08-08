import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import ListingCard from '@/components/listing/ListingCard';
import { getEffectiveTier } from '@/lib/subscriptionTiers';
import RatingDisplay from '@/components/rating/RatingDisplay';

// Renders the two "Saved" grids on the dashboard: vehicles (reuses
// ListingCard so the save icon there stays in sync with what's shown
// here) and dealers (a lighter inline tile — DealerProfile is too heavy
// to reuse for a grid of many dealers). Self-contained: fetches its own
// data on mount rather than making dashboard.jsx thread more state
// through, since nothing else on the page needs this data.
export default function SavedItemsSection() {
  const { t } = useTranslation();
  const [vehicles, setVehicles] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('vehicles');

  const fetchSaved = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/wishlist');
      setVehicles(data.vehicles || []);
      setDealers(data.dealers || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSaved(); }, [fetchSaved]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-xl font-bold">{t('savedItems')}</h2>
      </div>

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab('vehicles')}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${tab === 'vehicles' ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-600'}`}
        >
          {t('savedVehicles')} ({vehicles.length})
        </button>
        <button
          onClick={() => setTab('dealers')}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${tab === 'dealers' ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-600'}`}
        >
          {t('savedDealers')} ({dealers.length})
        </button>
      </div>

      {loading ? (
        <Spinner />
      ) : tab === 'vehicles' ? (
        vehicles.length === 0 ? (
          <p className="text-ink-500">{t('noSavedVehicles')}</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {vehicles.map((v) => <ListingCard key={v._id} vehicle={v} />)}
          </div>
        )
      ) : dealers.length === 0 ? (
        <p className="text-ink-500">{t('noSavedDealers')}</p>
      ) : (
        <>
          <p className="text-xs text-ink-400 mb-3">{t('followingDealersNote')}</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {dealers.map((d) => (
            <Link key={d._id} href={`/dealer/${d._id}`} className="app-card p-4 block hover:shadow-card-hover transition">
              <p className="font-semibold text-ink-900">{d.shop?.name || d.name || 'Dealer'}</p>
              <p className="text-sm text-ink-500 mt-0.5">{d.shop?.district || ''}</p>
              {/* Not a raw d.subscription?.status === 'active' check — see
                  the identical fix in ListingCard.jsx/ListingDetail.jsx
                  from the Phase 2/3 hardening pass. */}
              {getEffectiveTier(d).label !== null && (
                <Badge type="dealer" className="mt-2">{t('dealerBadge')}</Badge>
              )}
              {d.isIdentityVerified && (
                <Badge type="verified" className="mt-2 ml-1">✓ {t('verifiedBadge')}</Badge>
              )}
              {d.ratingSummary?.count > 0 && (
                <div className="mt-2">
                  <RatingDisplay average={d.ratingSummary.average} count={d.ratingSummary.count} size="xs" />
                </div>
              )}
            </Link>
          ))}
          </div>
        </>
      )}
    </div>
  );
}
