import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import NotAvailableScreen from './NotAvailableScreen';
import Spinner from '@/components/ui/Spinner';

const CACHE_KEY = 'garidekho_service_area_check';

// Cached for the browser session (sessionStorage clears itself on tab
// close) rather than re-checked on every navigation — matches the
// roadmap's "run once per session, re-run on fresh login or an explicit
// location change" guidance. Cleared explicitly by anything that changes
// where the app thinks the user is (see components/settings/LocationSettings.jsx).
export function clearServiceAreaCache() {
  if (typeof window !== 'undefined') sessionStorage.removeItem(CACHE_KEY);
}

export default function ServiceAreaGate({ children }) {
  const router = useRouter();
  // Admins need to reach the admin panel regardless of their own current
  // location — gating that would be a genuine operational hazard, not a
  // safety feature.
  const isAdminRoute = router.pathname.startsWith('/admin');

  const [state, setState] = useState(isAdminRoute ? 'available' : 'checking');
  const [lastCoords, setLastCoords] = useState(null);

  useEffect(() => {
    if (isAdminRoute) return;

    const cached = typeof window !== 'undefined' ? sessionStorage.getItem(CACHE_KEY) : null;
    if (cached) {
      const parsed = JSON.parse(cached);
      setState(parsed.available ? 'available' : 'unavailable');
      setLastCoords(parsed.coords || null);
      return;
    }

    runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminRoute]);

  const runCheck = () => {
    setState('checking');
    if (!navigator.geolocation) {
      setState('needsLocation');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLastCoords(coords);
        try {
          const { data } = await api.get('/service-areas/check', { params: coords });
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ available: data.available, coords }));
          setState(data.available ? 'available' : 'unavailable');
        } catch (err) {
          console.error('Service area check failed:', err);
          // Fail open on an infrastructure error — a broken check
          // shouldn't lock every real visitor out of the app. This is
          // different from "unavailable" (a real, known answer) and from
          // "needsLocation" (no coordinates at all).
          setState('available');
        }
      },
      () => setState('needsLocation'),
      { timeout: 10000, maximumAge: 300000 }
    );
  };

  if (state === 'checking') {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner />
      </div>
    );
  }

  if (state === 'needsLocation') {
    return <NotAvailableScreen reason="needsLocation" onRetry={runCheck} />;
  }

  if (state === 'unavailable') {
    return <NotAvailableScreen reason="outOfArea" coords={lastCoords} />;
  }

  return children;
}
