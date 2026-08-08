import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import Spinner from '@/components/ui/Spinner';
import UpgradePrompt from '@/components/dashboard/UpgradePrompt';

function StatCard({ label, value, sub }) {
  return (
    <div className="app-card p-4">
      <p className="text-2xl font-bold text-ink-900">{value}</p>
      <p className="text-sm text-ink-500 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-ink-400 mt-1">{sub}</p>}
    </div>
  );
}

// Dealer-only analytics view. See /api/dealer/analytics for exactly
// which numbers here are real vs. deliberately omitted (no fake "views
// over time" chart, no "chats" count — this app doesn't track either
// yet, see that route's doc comment).
export default function AnalyticsSection() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [needsUpgrade, setNeedsUpgrade] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/dealer/analytics');
      setData(data);
    } catch (err) {
      if (err.response?.data?.requiresUpgrade) setNeedsUpgrade(true);
      else console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  if (loading) return <Spinner />;
  if (needsUpgrade) return <UpgradePrompt featureLabel={t('analytics')} requiredTier={t('proOrProMax')} />;
  if (!data) return null;

  const { totals, listings, topViewed, viewsLast30Days } = data;

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">{t('analytics')}</h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard label={t('totalViews')} value={totals.totalViews} />
        <StatCard label={t('totalLeads')} value={totals.totalLeads} />
        <StatCard label={t('totalSaves')} value={totals.totalSaves} />
        <StatCard
          label={t('conversionRate')}
          value={totals.conversionRate != null ? `${totals.conversionRate}%` : '—'}
          sub={totals.conversionRate == null ? t('noResolvedLeadsYet') : null}
        />
      </div>

      {viewsLast30Days?.length > 0 && (
        <div className="mb-6">
          <h3 className="font-semibold text-ink-700 mb-1">{t('viewsLast30Days')}</h3>
          <p className="text-xs text-ink-400 mb-2">{t('viewsChartNote')}</p>
          <div className="flex items-end gap-0.5 h-16">
            {viewsLast30Days.map((d) => {
              const max = Math.max(...viewsLast30Days.map((x) => x.count), 1);
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.count}`}
                  className="flex-1 bg-brand-400 rounded-t hover:bg-brand-600 transition min-w-[2px]"
                  style={{ height: `${(d.count / max) * 100}%` }}
                />
              );
            })}
          </div>
        </div>
      )}

      {topViewed?.length > 0 && (
        <div className="mb-6">
          <h3 className="font-semibold text-ink-700 mb-2">{t('topPerforming')}</h3>
          <div className="space-y-2">
            {topViewed.map((v) => (
              <div key={v._id} className="app-card p-3 flex items-center gap-3">
                {v.image ? (
                  <img src={v.image} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-ink-100 flex items-center justify-center text-xl shrink-0">🚘</div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{v.brand} {v.model}</p>
                  <p className="text-xs text-ink-400">
                    👁 {v.views} · ❤ {v.saves} · 📞 {v.leads}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="font-semibold text-ink-700 mb-2">{t('allListingsPerformance')}</h3>
        {listings.length === 0 ? (
          <p className="text-ink-500 text-sm">{t('noListingsYet')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[480px]">
              <thead>
                <tr className="text-left text-ink-500 border-b border-ink-100">
                  <th className="py-2 pr-3 font-medium">{t('vehicle')}</th>
                  <th className="py-2 px-3 font-medium text-right">{t('views')}</th>
                  <th className="py-2 px-3 font-medium text-right">{t('saves')}</th>
                  <th className="py-2 px-3 font-medium text-right">{t('leads')}</th>
                  <th className="py-2 pl-3 font-medium text-right">{t('status')}</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((v) => (
                  <tr key={v._id} className="border-b border-ink-50">
                    <td className="py-2 pr-3">{v.brand} {v.model} ({v.year})</td>
                    <td className="py-2 px-3 text-right">{v.views}</td>
                    <td className="py-2 px-3 text-right">{v.saves}</td>
                    <td className="py-2 px-3 text-right">{v.leads}</td>
                    <td className="py-2 pl-3 text-right text-xs text-ink-500 capitalize">{v.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
