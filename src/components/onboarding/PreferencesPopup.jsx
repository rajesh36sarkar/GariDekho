import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@/components/ui/Button';
import { VEHICLE_TYPES, HOW_HEARD_SOURCES, ONBOARDING_BUDGET_PRESETS } from '@/lib/constants';

// Multi-step onboarding wizard shown once, right after login/role-selection/
// profile-completion — see AuthContext.jsx showPreferencesPopup. Every step
// is skippable individually (buttons default to "no answer") and the whole
// thing can be skipped at once via the header link, so this never actually
// blocks anyone from reaching the app; it just captures a few soft signals
// while it has their attention. Both "save" and "skip" hit the same
// /user/preferences endpoint (skip just sends blank values) so
// preferences.completedAt gets set either way and this never shows twice.
const STEPS = ['purpose', 'vehicleTypes', 'budget', 'howHeard', 'wantsToSell'];

export default function PreferencesPopup({ onSave, onSkip }) {
  const { t } = useTranslation();
  const [stepIndex, setStepIndex] = useState(0);
  const [purpose, setPurpose] = useState(null);
  const [selectedTypes, setSelectedTypes] = useState([]);
  const [selectedBudget, setSelectedBudget] = useState(null);
  const [howHeard, setHowHeard] = useState(null);
  const [wantsToSell, setWantsToSell] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const step = STEPS[stepIndex];
  const isLastStep = stepIndex === STEPS.length - 1;

  const toggleType = (type) => {
    setSelectedTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  };

  const goNext = () => {
    if (!isLastStep) setStepIndex((i) => i + 1);
  };
  const goBack = () => {
    if (stepIndex > 0) setStepIndex((i) => i - 1);
  };

  const buildPayload = () => {
    const budget = selectedBudget != null ? ONBOARDING_BUDGET_PRESETS[selectedBudget] : {};
    return {
      vehicleTypes: selectedTypes,
      brands: [],
      minBudget: budget.min ?? null,
      maxBudget: budget.max ?? null,
      purpose: purpose ?? undefined,
      howHeard: howHeard ?? null,
      wantsToSell: wantsToSell,
    };
  };

  const submit = async (skipAll) => {
    setBusy(true);
    setError('');
    try {
      const payload = skipAll
        ? { vehicleTypes: [], brands: [], purpose: undefined, howHeard: null, wantsToSell: null }
        : buildPayload();
      await (skipAll ? onSkip(payload) : onSave(payload));
    } catch (err) {
      setError(err.message || t('genericError'));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="app-card w-full max-w-md p-8 shadow-popover animate-slide-up">
        {/* Progress dots + skip-everything link */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex gap-1.5">
            {STEPS.map((s, i) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIndex ? 'w-6 bg-brand-600' : i < stepIndex ? 'w-1.5 bg-brand-300' : 'w-1.5 bg-ink-200'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => submit(true)}
            className="text-xs font-semibold text-ink-400 hover:text-ink-600 transition"
          >
            {t('skipForNow')}
          </button>
        </div>

        {error && (
          <p className="text-red-600 mb-4 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
        )}

        {/* ---------------- Step: purpose ---------------- */}
        {step === 'purpose' && (
          <div>
            <h2 className="text-xl font-extrabold text-ink-900 mb-1 text-center">{t('purposeTitle')}</h2>
            <p className="text-ink-500 text-sm mb-6 text-center">{t('purposeSubtitle')}</p>
            <div className="space-y-3">
              {['buy', 'sell', 'both'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPurpose(p)}
                  className={`w-full py-3 px-4 rounded-xl text-sm font-semibold border-2 transition text-left ${
                    purpose === p
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-ink-700 border-ink-200 hover:border-brand-300'
                  }`}
                >
                  {t(`purpose_${p}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ---------------- Step: vehicleTypes ---------------- */}
        {step === 'vehicleTypes' && (
          <div>
            <h2 className="text-xl font-extrabold text-ink-900 mb-1 text-center">{t('preferencesTitle')}</h2>
            <p className="text-ink-500 text-sm mb-6 text-center">{t('preferencesSubtitle')}</p>
            <p className="text-xs font-bold text-ink-600 mb-2 uppercase tracking-wide">{t('interestedInLabel')}</p>
            <div className="flex gap-2 mb-2 flex-wrap">
              {VEHICLE_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleType(type)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold border transition ${
                    selectedTypes.includes(type)
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-ink-700 border-ink-200 hover:border-brand-300'
                  }`}
                >
                  {t(type)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ---------------- Step: budget ---------------- */}
        {step === 'budget' && (
          <div>
            <h2 className="text-xl font-extrabold text-ink-900 mb-1 text-center">{t('budgetTitle')}</h2>
            <p className="text-ink-500 text-sm mb-6 text-center">{t('budgetSubtitle')}</p>
            <div className="space-y-2">
              {ONBOARDING_BUDGET_PRESETS.map((preset, i) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => setSelectedBudget(i)}
                  className={`w-full px-4 py-3 rounded-xl text-sm font-medium border-2 transition text-left ${
                    selectedBudget === i
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-ink-700 border-ink-200 hover:border-brand-300'
                  }`}
                >
                  {t(preset.key)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ---------------- Step: howHeard ---------------- */}
        {step === 'howHeard' && (
          <div>
            <h2 className="text-xl font-extrabold text-ink-900 mb-1 text-center">{t('howHeardTitle')}</h2>
            <p className="text-ink-500 text-sm mb-6 text-center">{t('howHeardSubtitle')}</p>
            <div className="grid grid-cols-1 gap-2">
              {HOW_HEARD_SOURCES.map((source) => (
                <button
                  key={source}
                  type="button"
                  onClick={() => setHowHeard(source)}
                  className={`w-full px-4 py-2.5 rounded-xl text-sm font-medium border-2 transition text-left ${
                    howHeard === source
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-ink-700 border-ink-200 hover:border-brand-300'
                  }`}
                >
                  {t(`howHeard_${source}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ---------------- Step: wantsToSell ---------------- */}
        {step === 'wantsToSell' && (
          <div>
            <h2 className="text-xl font-extrabold text-ink-900 mb-1 text-center">{t('wantsToSellTitle')}</h2>
            <p className="text-ink-500 text-sm mb-6 text-center">{t('wantsToSellSubtitle')}</p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setWantsToSell(true)}
                className={`flex-1 py-3.5 rounded-xl text-sm font-semibold border-2 transition ${
                  wantsToSell === true
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-ink-700 border-ink-200 hover:border-emerald-300'
                }`}
              >
                {t('yes')}
              </button>
              <button
                type="button"
                onClick={() => setWantsToSell(false)}
                className={`flex-1 py-3.5 rounded-xl text-sm font-semibold border-2 transition ${
                  wantsToSell === false
                    ? 'bg-ink-600 text-white border-ink-600'
                    : 'bg-white text-ink-700 border-ink-200 hover:border-ink-300'
                }`}
              >
                {t('no')}
              </button>
            </div>
          </div>
        )}

        {/* ---------------- Nav buttons ---------------- */}
        <div className="flex gap-3 mt-8">
          {stepIndex > 0 && (
            <Button type="button" variant="secondary" disabled={busy} onClick={goBack} className="flex-1 !py-3">
              {t('back')}
            </Button>
          )}
          {!isLastStep ? (
            <Button type="button" variant="primary" disabled={busy} onClick={goNext} className="flex-1 !py-3">
              {t('next')}
            </Button>
          ) : (
            <Button type="button" variant="primary" disabled={busy} onClick={() => submit(false)} className="flex-1 !py-3">
              {busy ? t('loading') : t('save')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
