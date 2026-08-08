import { useRouter } from 'next/router';
import { useTranslation } from 'react-i18next';
import { useCompare } from '@/context/CompareContext';

// Floating bar, fixed to the bottom of the viewport, that appears once at
// least one vehicle is selected for comparison — visible across every
// page (mounted once in _app.jsx) so the selection stays visible as the
// user keeps browsing to pick more. Needs 2+ to actually compare (a
// single vehicle has nothing to compare against), so the Compare button
// itself stays disabled until then.
//
// Positioned at bottom-16 (not bottom-0) on mobile to sit above
// BottomNav.jsx, which is fixed to the true bottom-0 at that breakpoint
// (md:hidden, h-16) — without the offset the two would overlap at the
// same z-index. Desktop has no BottomNav, so bottom-0 there is correct.
export default function CompareBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const { ids, clear, remove, maxCompare } = useCompare();

  if (ids.length === 0) return null;
  // Don't show the bar at all ON the compare page itself — it would just
  // float over the very content it's describing.
  if (router.pathname === '/compare') return null;

  return (
    <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-40 bg-ink-950 text-white px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.25)]">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="font-semibold">{t('compareCount', { count: ids.length, max: maxCompare })}</span>
          <button onClick={clear} className="text-sm text-ink-300 hover:text-white underline underline-offset-2">
            {t('clearAll')}
          </button>
        </div>
        <button
          onClick={() => router.push(`/compare?ids=${ids.join(',')}`)}
          disabled={ids.length < 2}
          className="bg-brand-500 hover:bg-brand-400 disabled:bg-ink-700 disabled:cursor-not-allowed text-white font-semibold px-5 py-2 rounded-xl transition"
        >
          {t('compareNow')}
        </button>
      </div>
    </div>
  );
}
