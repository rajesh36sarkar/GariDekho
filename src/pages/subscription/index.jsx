import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import SubscribeButton from '@/components/subscription/SubscribeButton';
import Badge from '@/components/ui/Badge';
import { TIERS } from '@/lib/subscriptionTiers';

export default function SubscriptionPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  if (!user) return <p className="p-4">Please login.</p>;

  const sub = user.subscription || {};
  const isActive = sub.status === 'active';
  const tierInfo = isActive && sub.tier ? TIERS[sub.tier] : null;

  return (
    <div className="max-w-lg mx-auto p-4 mt-10">
      <h1 className="text-2xl font-bold mb-4 text-center">{t('subscription')}</h1>

      {isActive && tierInfo && (
        <div className="bg-green-50 p-4 rounded-xl mb-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <p className="text-green-800 font-semibold">{t('activePlan')}: {tierInfo.label}</p>
            {sub.tier === 'pro_max' && <Badge type="pro_max">✔ {t('proMax')}</Badge>}
          </div>
          <p className="text-sm text-green-700">
            {sub.tier === 'trial' ? t('trialExpiresOn') : t('expiresOn')}: {new Date(sub.expiresAt).toLocaleDateString('en-IN')}
          </p>
        </div>
      )}

      {/* Always shown, even with an active subscription — upgrading from
          Pro to Pro Max (or renewing) is a real, expected action, not
          something to hide once a dealer has any active plan. The
          previous version of this page hid SubscribeButton entirely once
          isActive was true, which meant a Pro dealer had no way to see
          or reach a Pro Max upgrade from here. */}
      <p className="text-ink-500 text-sm mb-3 text-center">
        {isActive ? t('changeOrRenewPlan') : t('upgradeToDealer')}
      </p>
      <SubscribeButton />
    </div>
  );
}
