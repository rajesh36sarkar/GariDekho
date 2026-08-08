import { useTranslation } from 'react-i18next';
import Link from 'next/link';

// Shown in place of a gated feature's content when the dealer's current
// tier doesn't include it (the API returns 403 { requiresUpgrade: true }
// — see lib/subscriptionTiers.js canAccessFeature() and every route that
// checks it). Deliberately visible rather than hiding the whole section:
// a trial dealer seeing "Analytics — upgrade to Pro" is the intended
// upsell moment, not something to hide from them.
export default function UpgradePrompt({ featureLabel, requiredTier }) {
  const { t } = useTranslation();
  return (
    <div className="app-card p-5 text-center bg-ink-50 border border-ink-100">
      <p className="text-2xl mb-1">🔒</p>
      <p className="font-semibold text-ink-800">{featureLabel}</p>
      <p className="text-sm text-ink-500 mt-1 mb-3">
        {t('featureRequiresTier', { tier: requiredTier })}
      </p>
      <Link href="/subscription" className="text-sm font-semibold text-brand-700 hover:underline">
        {t('viewPlans')}
      </Link>
    </div>
  );
}
