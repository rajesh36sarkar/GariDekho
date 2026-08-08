import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function RoleSelector({ onSelect }) {
  const { t } = useTranslation();
  const [pendingRole, setPendingRole] = useState(null);
  const [error, setError] = useState('');

  const handleClick = async (role) => {
    if (pendingRole) return; // prevent double-submit while a request is in flight
    setError('');
    setPendingRole(role);
    try {
      await onSelect(role);
      // On success the parent unmounts this modal (setShowRoleSelector(false)),
      // so there's nothing further to do here.
    } catch (err) {
      setError(err.message || t('genericError'));
      setPendingRole(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="app-card w-full max-w-md p-8 text-center shadow-popover animate-slide-up">
        <h2 className="text-2xl font-extrabold text-ink-900 mb-2">{t('roleSelectorTitle')}</h2>
        <p className="mb-6 text-ink-500 text-sm">{t('roleSelectorSubtitle')}</p>

        {error && (
          <p className="text-red-600 mb-4 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="space-y-3">
          <button
            onClick={() => handleClick('dealer')}
            disabled={!!pendingRole}
            className="w-full py-3.5 px-4 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition shadow-card flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            🏍️ {pendingRole === 'dealer' ? t('loading') : t('roleDealer')}
          </button>
          <button
            onClick={() => handleClick('individual')}
            disabled={!!pendingRole}
            className="w-full py-3.5 px-4 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700 transition shadow-card flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            👤 {pendingRole === 'individual' ? t('loading') : t('roleIndividual')}
          </button>
        </div>
      </div>
    </div>
  );
}
