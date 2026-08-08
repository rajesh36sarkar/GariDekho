import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import api from '@/lib/api';
import Spinner from '@/components/ui/Spinner';

const STATUS_ORDER = ['new', 'contacted', 'negotiating', 'won', 'lost'];
const STATUS_COLORS = {
  new: 'bg-blue-50 text-blue-700 ring-blue-200',
  contacted: 'bg-amber-50 text-amber-700 ring-amber-200',
  negotiating: 'bg-purple-50 text-purple-700 ring-purple-200',
  won: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  lost: 'bg-ink-100 text-ink-500 ring-ink-200',
};

// Dealer-only CRM section for the dashboard — every buyer who tapped
// Call or WhatsApp on one of this dealer's listings shows up here (see
// /api/leads and the trackLead() hook in ListingDetail.jsx). Rendered
// only when dashboard.jsx knows the signed-in user is a dealer; doesn't
// re-check that itself since a non-dealer would just get an empty list
// from the API's own dealer-scoped query anyway.
export default function LeadsSection() {
  const { t } = useTranslation();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/leads');
      setLeads(data.leads || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  const handleStatusChange = async (leadId, status) => {
    const prev = leads;
    // Optimistic update — a status dropdown should feel instant, this is
    // the dealer's own quick-triage action on a list they're staring at.
    setLeads((ls) => ls.map((l) => (l._id === leadId ? { ...l, status } : l)));
    try {
      await api.patch(`/leads/${leadId}`, { status });
    } catch (err) {
      setLeads(prev); // roll back on failure
    }
  };

  const visibleLeads = filter === 'all' ? leads : leads.filter((l) => l.status === filter);

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <h2 className="text-xl font-bold">{t('leads')} ({leads.length})</h2>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="border border-ink-200 rounded-lg px-2.5 py-1.5 text-sm bg-white"
        >
          <option value="all">{t('allStatuses')}</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>{t(`leadStatus_${s}`)}</option>
          ))}
        </select>
      </div>

      {visibleLeads.length === 0 ? (
        <p className="text-ink-500">{leads.length === 0 ? t('noLeadsYet') : t('noLeadsForFilter')}</p>
      ) : (
        <div className="space-y-2">
          {visibleLeads.map((lead) => (
            <div key={lead._id} className="app-card p-3.5 flex items-center gap-3 flex-wrap">
              {lead.vehicle?.images?.[0] ? (
                <img src={lead.vehicle.images[0].url} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-ink-100 flex items-center justify-center text-xl shrink-0">🚘</div>
              )}
              <div className="flex-1 min-w-[160px]">
                <Link href={`/listing/${lead.vehicle?._id}`} className="font-medium text-ink-900 hover:text-brand-700 transition">
                  {lead.vehicle?.brand} {lead.vehicle?.model}
                </Link>
                <p className="text-sm text-ink-500 mt-0.5">
                  {lead.buyerName || lead.buyer?.name || t('buyer')} · {lead.buyerPhone || lead.buyer?.phoneNumber || '—'}
                </p>
                <p className="text-xs text-ink-400 mt-0.5">
                  {t('lastContact')}: {new Date(lead.lastContactedAt).toLocaleDateString('en-IN')}
                  {lead.contactCount > 1 && ` · ${t('contactedTimes', { count: lead.contactCount })}`}
                </p>
              </div>
              <select
                value={lead.status}
                onChange={(e) => handleStatusChange(lead._id, e.target.value)}
                className={`text-xs font-semibold px-2.5 py-1.5 rounded-full ring-1 ring-inset border-none outline-none ${STATUS_COLORS[lead.status] || STATUS_COLORS.new}`}
              >
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>{t(`leadStatus_${s}`)}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
