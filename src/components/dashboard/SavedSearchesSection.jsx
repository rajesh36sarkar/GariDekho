import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import Spinner from '@/components/ui/Spinner';

// Dashboard list of the user's saved searches, with pause/resume and
// delete. Self-contained (fetches its own data), same pattern as
// SavedItemsSection — nothing else on the dashboard needs this data.
export default function SavedSearchesSection() {
  const { t } = useTranslation();
  const [searches, setSearches] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchSearches = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/saved-searches');
      setSearches(data.searches || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSearches(); }, [fetchSearches]);

  const handleToggleActive = async (search) => {
    const nextActive = !search.active;
    // Optimistic update — a pause/resume toggle should feel instant.
    setSearches((prev) => prev.map((s) => (s._id === search._id ? { ...s, active: nextActive } : s)));
    try {
      await api.patch(`/saved-searches/${search._id}`, { active: nextActive });
    } catch (err) {
      // Roll back on failure.
      setSearches((prev) => prev.map((s) => (s._id === search._id ? { ...s, active: search.active } : s)));
    }
  };

  const handleDelete = async (id) => {
    const prev = searches;
    setSearches((s) => s.filter((x) => x._id !== id));
    try {
      await api.delete(`/saved-searches/${id}`);
    } catch (err) {
      setSearches(prev); // roll back
    }
  };

  if (loading) return <Spinner />;

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">{t('savedSearches')}</h2>
      {searches.length === 0 ? (
        <p className="text-ink-500">{t('noSavedSearches')}</p>
      ) : (
        <div className="space-y-2">
          {searches.map((s) => (
            <div key={s._id} className="app-card p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className={`font-medium truncate ${s.active ? 'text-ink-900' : 'text-ink-400'}`}>{s.label}</p>
                <p className="text-xs text-ink-400 mt-0.5">
                  {s.lastMatchedAt
                    ? `${t('lastMatched')}: ${new Date(s.lastMatchedAt).toLocaleDateString('en-IN')}`
                    : t('noMatchesYet')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleToggleActive(s)}
                  className="text-sm px-3 py-1.5 rounded-lg bg-ink-100 text-ink-700 hover:bg-ink-200 transition"
                >
                  {s.active ? t('pause') : t('resume')}
                </button>
                <button
                  onClick={() => handleDelete(s._id)}
                  className="text-sm px-3 py-1.5 rounded-lg text-red-600 hover:bg-red-50 transition"
                >
                  {t('delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
