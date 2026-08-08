import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import api from '@/lib/api';
import Spinner from '@/components/ui/Spinner';
import UpgradePrompt from '@/components/dashboard/UpgradePrompt';

function RankedList({ items, emptyText, translateLabels, t }) {
  if (!items || items.length === 0) return <p className="text-sm text-ink-400">{emptyText}</p>;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <div className="space-y-1.5">
      {items.map((item) => (
        <div key={item.key} className="flex items-center gap-2">
          <span className="text-sm text-ink-700 w-24 truncate shrink-0">
            {translateLabels ? t(item.key) : item.key}
          </span>
          <div className="flex-1 h-2 bg-ink-100 rounded-full overflow-hidden">
            <div className="h-full bg-brand-500 rounded-full" style={{ width: `${(item.count / max) * 100}%` }} />
          </div>
          <span className="text-xs text-ink-400 w-6 text-right shrink-0">{item.count}</span>
        </div>
      ))}
    </div>
  );
}

// "What should I stock" — see /api/dealer/demand for exactly which two
// signals feed this (nearby unmatched saved searches, and AI-chat search
// intent scoped to the dealer's district) and why it's deliberately NOT
// platform-wide data.
export default function DemandSection() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [needsUpgrade, setNeedsUpgrade] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchDemand = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/dealer/demand');
      setData(data);
    } catch (err) {
      if (err.response?.data?.requiresUpgrade) setNeedsUpgrade(true);
      else console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDemand(); }, [fetchDemand]);

  if (loading) return <Spinner />;
  if (needsUpgrade) return <UpgradePrompt featureLabel={t('demandInsights')} requiredTier={t('proMaxOnly')} />;
  if (!data) return null;

  if (!data.hasLocation) {
    return (
      <div>
        <h2 className="text-xl font-bold mb-2">{t('demandInsights')}</h2>
        <p className="text-ink-500 text-sm">
          {t('setLocationForDemand')}{' '}
          <Link href="/dashboard#location" className="text-brand-700 font-medium hover:underline">
            {t('setLocation')}
          </Link>
        </p>
      </div>
    );
  }

  const { savedSearchDemand, chatSearchDemand, radiusKm } = data;

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('demandInsights')}</h2>
      <p className="text-sm text-ink-400 mb-4">{t('demandSubtitle', { radius: radiusKm })}</p>

      <div className="app-card p-4 mb-4 bg-brand-50 border border-brand-100">
        <p className="text-sm text-ink-700">
          <strong>{savedSearchDemand.stillUnmatched}</strong> {t('unmatchedBuyersNearby', { total: savedSearchDemand.totalNearby })}
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-4">
        <div>
          <h3 className="font-semibold text-ink-700 mb-2 text-sm">{t('mostWantedBrands')}</h3>
          <RankedList items={savedSearchDemand.topBrandsWanted} emptyText={t('notEnoughDataYet')} t={t} />
        </div>
        <div>
          <h3 className="font-semibold text-ink-700 mb-2 text-sm">{t('mostWantedType')}</h3>
          <RankedList items={savedSearchDemand.topTypesWanted} emptyText={t('notEnoughDataYet')} translateLabels t={t} />
        </div>
      </div>

      <div className="mb-4">
        <h3 className="font-semibold text-ink-700 mb-2 text-sm">{t('mostWantedBudget')}</h3>
        <div className="space-y-1.5">
          {savedSearchDemand.budgetBands.map((band) => {
            const max = Math.max(...savedSearchDemand.budgetBands.map((b) => b.count), 1);
            return (
              <div key={band.label} className="flex items-center gap-2">
                <span className="text-sm text-ink-700 w-36 truncate shrink-0">{band.label}</span>
                <div className="flex-1 h-2 bg-ink-100 rounded-full overflow-hidden">
                  <div className="h-full bg-accent-500 rounded-full" style={{ width: `${(band.count / max) * 100}%` }} />
                </div>
                <span className="text-xs text-ink-400 w-6 text-right shrink-0">{band.count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {chatSearchDemand.scoped && (
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-semibold text-ink-700 mb-2 text-sm">{t('aiSearchBrandsAsked')}</h3>
            <RankedList items={chatSearchDemand.topBrandsAsked} emptyText={t('notEnoughDataYet')} t={t} />
          </div>
          <div>
            <h3 className="font-semibold text-ink-700 mb-2 text-sm">{t('aiSearchTypesAsked')}</h3>
            <RankedList items={chatSearchDemand.topTypesAsked} emptyText={t('notEnoughDataYet')} translateLabels t={t} />
          </div>
        </div>
      )}
    </div>
  );
}
