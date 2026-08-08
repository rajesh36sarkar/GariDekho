import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useAuthGate } from '@/context/AuthGateContext';
import Button from '@/components/ui/Button';

// Renders a "🔔 Notify me" action that saves the current search filters
// + location as a SavedSearch. Used from the home page's empty-results
// state (see index.jsx) — that's the moment "notify me when this
// exists" is most obviously useful, per the product brief's example
// flow (search Hero Splendor under ₹80k, nothing found, offer to save it).
export default function SaveSearchButton({ filters, location }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { requireAuth } = useAuthGate();
  const [state, setState] = useState('idle'); // idle | saving | saved | error

  const handleSave = async () => {
    if (!user?._id) {
      requireAuth(handleSave); // re-run this same handler once logged in, rather than losing the search context
      return;
    }
    setState('saving');
    try {
      await api.post('/saved-searches', {
        vehicleType: filters.type || null,
        brand: filters.brand || null,
        minPrice: filters.minPrice || null,
        maxPrice: filters.maxPrice || null,
        year: filters.year || null,
        radiusKm: filters.radius || 20,
        lat: location?.lat,
        lng: location?.lng,
      });
      setState('saved');
    } catch (err) {
      setState('error');
    }
  };

  if (state === 'saved') {
    return <p className="text-emerald-700 font-medium">✓ {t('savedSearchConfirmed')}</p>;
  }

  return (
    <div className="text-center">
      <p className="text-ink-500 mb-3">{t('noListingsForSearch')}</p>
      <Button onClick={handleSave} disabled={state === 'saving'} variant="accent">
        🔔 {state === 'saving' ? t('saving') : t('notifyMeWhenAvailable')}
      </Button>
      {state === 'error' && <p className="text-sm text-red-600 mt-2">{t('savedSearchError')}</p>}
    </div>
  );
}
