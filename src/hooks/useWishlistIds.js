import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

// Shared "is this saved, and let me toggle it" state for any page that
// renders vehicle or dealer cards. Fetches the signed-in user's saved IDs
// once per mount (not per-card) and exposes a toggle function that updates
// local state optimistically from the toggle endpoint's response — so
// clicking a save icon on a search results page feels instant instead of
// waiting on a full wishlist re-fetch.
//
// Renders with everything empty/no-op when signed out, so callers (e.g.
// ListingCard) don't need their own auth branching just to show the save
// button in a logged-out state.
export function useWishlistIds() {
  const { user } = useAuth();
  const [vehicleIds, setVehicleIds] = useState(new Set());
  const [dealerIds, setDealerIds] = useState(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user?._id) {
      setVehicleIds(new Set());
      setDealerIds(new Set());
      setLoaded(false);
      return;
    }
    let cancelled = false;
    api.get('/wishlist/ids').then(({ data }) => {
      if (cancelled) return;
      setVehicleIds(new Set(data.vehicleIds || []));
      setDealerIds(new Set(data.dealerIds || []));
      setLoaded(true);
    }).catch(() => { /* leave sets empty — cards just show as unsaved */ });
    return () => { cancelled = true; };
  }, [user?._id]);

  const toggle = useCallback(async (type, id) => {
    if (!user?._id) return null; // caller should route to login instead of calling this
    const { data } = await api.post('/wishlist/toggle', { type, id });
    const setFn = type === 'vehicle' ? setVehicleIds : setDealerIds;
    setFn((prev) => {
      const next = new Set(prev);
      if (data.saved) next.add(id); else next.delete(id);
      return next;
    });
    return data.saved;
  }, [user?._id]);

  return {
    isVehicleSaved: (id) => vehicleIds.has(id),
    isDealerSaved: (id) => dealerIds.has(id),
    toggleVehicle: (id) => toggle('vehicle', id),
    toggleDealer: (id) => toggle('dealer', id),
    loaded,
    signedIn: !!user?._id,
  };
}
