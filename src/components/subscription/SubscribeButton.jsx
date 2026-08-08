import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import api from '@/lib/api';
import { SUBSCRIPTION_PLANS } from '@/lib/constants';
import { TIERS } from '@/lib/subscriptionTiers';
import { openRazorpayCheckout } from '@/lib/razorpayCheckout';
import { useAuth } from '@/context/AuthContext';

// Real Razorpay checkout for the two PAID tiers (Pro / Pro Max), each
// with a monthly/yearly billing toggle — see lib/subscriptionTiers.js
// for what each tier grants and constants.js SUBSCRIPTION_PLANS for
// pricing. The free trial is a separate action entirely (no payment
// involved) — see TrialButton below, rendered alongside this.
function TierCard({ tierKey, billingCycle, onBillingCycleChange, onSubscribe, loading, currentTier }) {
  const { t } = useTranslation();
  const tierInfo = TIERS[tierKey];
  const plan = SUBSCRIPTION_PLANS[tierKey][billingCycle];
  const isCurrent = currentTier === tierKey;
  const isProMax = tierKey === 'pro_max';

  return (
    <div className={`border rounded-xl p-4 ${isProMax ? 'border-accent-300 bg-gradient-to-br from-accent-50/50 to-transparent' : ''}`}>
      <div className="flex items-center gap-2 mb-1">
        <p className="font-semibold">{tierInfo.label}</p>
        {isProMax && <Badge type="pro_max">✔ {t('proMax')}</Badge>}
        {isCurrent && <Badge type="default">{t('currentPlan')}</Badge>}
      </div>
      <ul className="text-sm text-ink-600 mt-2 space-y-1 mb-3">
        <li>• {t('listingsUpTo', { count: tierInfo.maxListings })}</li>
        <li>• {t('photosUpTo', { count: tierInfo.maxPhotos })}</li>
        {tierInfo.features.analytics && <li>• {t('featureAnalytics')}</li>}
        {tierInfo.features.aiTools && <li>• {t('featureAiTools')}</li>}
        {tierInfo.features.demandInsights && <li>• {t('featureDemandInsights')}</li>}
        {tierInfo.rankingBoost > 0 && <li>• {t('featureRankingBoost')}</li>}
      </ul>

      <div className="flex items-center gap-2 mb-3 text-sm">
        <button
          onClick={() => onBillingCycleChange(tierKey, 'monthly')}
          className={`px-2.5 py-1 rounded-lg ${billingCycle === 'monthly' ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-600'}`}
        >
          {t('monthly')}
        </button>
        <button
          onClick={() => onBillingCycleChange(tierKey, 'yearly')}
          className={`px-2.5 py-1 rounded-lg ${billingCycle === 'yearly' ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-600'}`}
        >
          {t('yearly')}
        </button>
      </div>

      <div className="flex items-center justify-between">
        <p className="font-bold text-lg">₹{plan.amount.toLocaleString('en-IN')}<span className="text-sm font-normal text-ink-400"> / {plan.days} {t('days')}</span></p>
        <Button
          onClick={() => onSubscribe(tierKey, billingCycle)}
          disabled={loading !== null || isCurrent}
          variant={isProMax ? 'accent' : 'primary'}
          className="!py-2 !px-4"
        >
          {loading === `${tierKey}:${billingCycle}` ? t('opening') : isCurrent ? t('active') : t('subscribe')}
        </Button>
      </div>
    </div>
  );
}

function TrialButton({ onStart, loading }) {
  const { t } = useTranslation();
  return (
    <div className="border border-dashed border-ink-300 rounded-xl p-4 flex items-center justify-between">
      <div>
        <p className="font-semibold">{t('freeTrial')}</p>
        <p className="text-sm text-ink-500">{t('freeTrialDescription')}</p>
      </div>
      <Button onClick={onStart} disabled={loading} variant="secondary" className="!py-2 !px-4">
        {loading ? t('starting') : t('startFreeTrial')}
      </Button>
    </div>
  );
}

export default function SubscribeButton() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const [billingCycles, setBillingCycles] = useState({ pro: 'monthly', pro_max: 'monthly' });
  const [loadingKey, setLoadingKey] = useState(null);
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState(null);

  const currentTier = user?.subscription?.status === 'active' ? user.subscription.tier : null;
  const trialAlreadyUsed = !!user?.subscription?.trialStartedAt;

  const handleBillingCycleChange = (tierKey, cycle) => {
    setBillingCycles((prev) => ({ ...prev, [tierKey]: cycle }));
  };

  const startTrial = async () => {
    setTrialLoading(true);
    setTrialError(null);
    try {
      const { data } = await api.post('/dealer/start-trial');
      updateUser({ subscription: data.subscription });
    } catch (err) {
      setTrialError(err.response?.data?.error || t('actionFailed'));
    } finally {
      setTrialLoading(false);
    }
  };

  const subscribe = async (tierKey, billingCycle) => {
    const loadKey = `${tierKey}:${billingCycle}`;
    setLoadingKey(loadKey);
    try {
      const { data } = await api.post('/payments/razorpay/initiate', {
        type: 'subscription',
        tier: tierKey,
        billingCycle,
      });

      await openRazorpayCheckout({
        order: data,
        name: 'GariDekho',
        onSuccess: async (result) => {
          try {
            await api.post('/payments/razorpay/verify', { paymentId: data.paymentId, ...result });
            window.location.href = `/payment/status?paymentId=${data.paymentId}`;
          } catch (err) {
            alert(err.response?.data?.error || 'Could not confirm payment. Please check your dashboard in a moment.');
            setLoadingKey(null);
          }
        },
        onDismiss: () => setLoadingKey(null),
      });
    } catch (err) {
      alert(err.response?.data?.error || 'Could not start payment. Please try again.');
      setLoadingKey(null);
    }
  };

  return (
    <div className="space-y-3">
      {!trialAlreadyUsed && !currentTier && (
        <>
          <TrialButton onStart={startTrial} loading={trialLoading} />
          {trialError && <p className="text-sm text-red-600">{trialError}</p>}
        </>
      )}

      <TierCard
        tierKey="pro"
        billingCycle={billingCycles.pro}
        onBillingCycleChange={handleBillingCycleChange}
        onSubscribe={subscribe}
        loading={loadingKey}
        currentTier={currentTier}
      />
      <TierCard
        tierKey="pro_max"
        billingCycle={billingCycles.pro_max}
        onBillingCycleChange={handleBillingCycleChange}
        onSubscribe={subscribe}
        loading={loadingKey}
        currentTier={currentTier}
      />

      <p className="text-xs text-ink-400">{t('paymentSecureNote')}</p>
    </div>
  );
}
