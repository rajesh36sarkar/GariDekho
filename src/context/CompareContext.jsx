import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { MAX_COMPARE_VEHICLES } from '@/lib/constants';

const STORAGE_KEY = 'garidekho_compare_ids';
const MAX_COMPARE = MAX_COMPARE_VEHICLES;

const CompareContext = createContext();

// Tracks which vehicle IDs are selected for comparison as the user
// browses across search results, the dealer profile page, and saved
// vehicles — a plain per-page useState wouldn't survive navigating from
// a search result to a listing detail page and back, which is exactly
// the flow "pick 2-3 things while browsing, then compare" needs.
//
// Persisted to localStorage (not just in-memory) so a selection survives
// a page refresh — this is a real browser app (not a Claude artifact,
// where localStorage is unavailable), so this is the correct and
// standard tool for small durable client-side UI state here.
export function CompareProvider({ children }) {
  const [ids, setIds] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(stored)) setIds(stored.slice(0, MAX_COMPARE));
    } catch {
      /* corrupt/blocked storage — just start empty */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return; // don't clobber storage with the initial empty state before hydration runs
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {
      /* storage full/blocked — comparison still works for this session */
    }
  }, [ids, hydrated]);

  const toggle = useCallback((id) => {
    setIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_COMPARE) return prev; // silently ignore — UI disables the control at the cap instead
      return [...prev, id];
    });
  }, []);

  const clear = useCallback(() => setIds([]), []);
  const remove = useCallback((id) => setIds((prev) => prev.filter((x) => x !== id)), []);

  return (
    <CompareContext.Provider value={{ ids, toggle, clear, remove, maxCompare: MAX_COMPARE }}>
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used within CompareProvider');
  return ctx;
}
