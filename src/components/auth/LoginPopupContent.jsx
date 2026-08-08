import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import Button from '@/components/ui/Button';

// Login-only, not signup — deliberately lighter than the full
// /auth/login page. This shows up mid-browse (see AuthGateContext),
// so it should get someone back to what they were doing as fast as
// possible; a full name/DOB/gender signup form doesn't belong in an
// interrupt like that. Someone who needs to create an account gets a
// link through to the full page instead.
export default function LoginPopupContent({ onSuccess }) {
  const { t } = useTranslation();
  const { loginWithGoogle, loginWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onSuccess?.();
    } catch (err) {
      setError(err.message || t('invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
      onSuccess?.();
    } catch (err) {
      setError(err.message || t('invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-1">
      <h2 className="text-lg font-bold text-ink-900 mb-1">{t('loginToContinue')}</h2>
      <p className="text-sm text-ink-500 mb-5">{t('loginToContinueSubtitle')}</p>

      {error && (
        <div role="alert" className="text-red-600 mb-3 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <Button type="button" variant="outline" onClick={handleGoogle} disabled={submitting} className="w-full mb-4">
        <img
          src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
          alt="Google"
          className="w-5 h-5"
        />
        {submitting ? t('loading') : t('continueWithGoogle')}
      </Button>

      <div className="flex items-center gap-3 text-xs text-ink-400 mb-4">
        <div className="flex-1 h-px bg-ink-100" />
        {t('or')}
        <div className="flex-1 h-px bg-ink-100" />
      </div>

      <form onSubmit={handleEmailLogin} className="space-y-3">
        <input
          type="text"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="app-input"
          placeholder={t('emailOrPhone')}
          autoComplete="email"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="app-input"
          placeholder={t('password')}
          autoComplete="current-password"
          required
        />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? t('loading') : t('signIn')}
        </Button>
      </form>

      <p className="text-xs text-ink-400 text-center mt-4">
        {t('noAccountYet')}{' '}
        <Link href="/auth/login" className="text-brand-700 font-medium">{t('signUp')}</Link>
      </p>
    </div>
  );
}
