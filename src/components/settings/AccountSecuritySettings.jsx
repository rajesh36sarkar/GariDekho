import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';

// Lets an account that signed up via Google (the only signup path now
// — see the trust/verification overhaul) add a password, so they can
// also log in with email+password afterward. This is the actual
// replacement for the old email/password SIGNUP form that used to be
// on /auth/login — that form created a brand-new account; this adds a
// second sign-in method to the account someone already has.
export default function AccountSecuritySettings() {
  const { t } = useTranslation();
  const { setAccountPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!PASSWORD_REGEX.test(password)) {
      setError(t('passwordHint'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('passwordsNoMatch'));
      return;
    }
    setSubmitting(true);
    try {
      await setAccountPassword(password);
      setSuccess(true);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return <p className="text-sm text-green-700">{t('passwordSetSuccess')}</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 max-w-sm">
      <p className="text-sm text-ink-500">{t('setPasswordDescription')}</p>
      {error && (
        <div role="alert" className="text-red-600 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </div>
      )}
      <div>
        <label htmlFor="new-password" className="app-label">{t('password')}</label>
        <input
          id="new-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="app-input"
          autoComplete="new-password"
          required
        />
        <p className="text-xs text-ink-400 mt-1">{t('passwordHint')}</p>
      </div>
      <div>
        <label htmlFor="confirm-new-password" className="app-label">{t('confirmPassword')}</label>
        <input
          id="confirm-new-password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="app-input"
          autoComplete="new-password"
          required
        />
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-50 px-4 py-2 rounded-lg"
      >
        {submitting ? t('loading') : t('setPassword')}
      </button>
    </form>
  );
}
