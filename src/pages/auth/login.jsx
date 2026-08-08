import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import ImageReel from '@/components/layout/ImageReel';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';

// Google-only account creation (trust/verification overhaul) — there is
// no email/password SIGNUP form anymore. Email+password remains a LOGIN
// method, for someone who already has an account (created via Google)
// and has since set a password from their dashboard (see
// components/settings/AccountSecuritySettings.jsx). This page therefore
// has no tabs anymore — signing in is signing in, and creating an
// account is the same "Continue with Google" button, which routes new
// users into RoleSelector / complete-profile the same way it always did.
export default function LoginPage() {
  const { t } = useTranslation();
  const { isAuthenticated, loading, user, loginWithGoogle, loginWithEmail } = useAuth();
  const router = useRouter();

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Redirect authenticated users
  useEffect(() => {
    if (!loading && isAuthenticated) {
      if (user?.needsProfileCompletion) {
        router.push('/complete-profile');
      } else {
        router.push('/dashboard');
      }
    }
  }, [isAuthenticated, loading, user, router]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginWithEmail(loginEmail, loginPassword);
    } catch (err) {
      setError(err.message || t('invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err.message || t('invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-50 via-ink-50 to-accent-50 p-4">
      <div className="flex flex-col md:flex-row max-w-4xl w-full bg-white rounded-2xl shadow-popover overflow-hidden">
        {/* Left: Form */}
        <div className="md:w-1/2 p-8 md:p-12 flex flex-col justify-center">
          <h1 className="text-3xl font-extrabold text-ink-900 mb-1 tracking-tight">
            {t('appName')}
          </h1>
          <p className="text-sm text-ink-500 mb-6">{t('loginOrSignupSubtitle')}</p>

          {error && (
            <div
              id="form-error"
              role="alert"
              className="text-red-600 mb-3 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2"
            >
              {error}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleLogin}
            disabled={submitting}
            className="w-full mb-5"
          >
            <img
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              alt="Google"
              className="w-5 h-5"
            />
            {submitting ? t('loading') : t('continueWithGoogle')}
          </Button>
          <p className="text-xs text-ink-400 text-center -mt-3 mb-5">{t('googleCreatesAccountNote')}</p>

          <div className="flex items-center gap-3 text-xs text-ink-400 mb-5">
            <div className="flex-1 h-px bg-ink-100" />
            {t('orLoginWithEmail')}
            <div className="flex-1 h-px bg-ink-100" />
          </div>

          <form onSubmit={handleLogin} className="space-y-4" aria-describedby="form-error">
            <div>
              <label htmlFor="login-email" className="app-label">
                {t('emailOrPhone')}
              </label>
              <input
                id="login-email"
                type="text"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="app-input"
                placeholder="example@mail.com"
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label htmlFor="login-password" className="app-label">
                {t('password')}
              </label>
              <input
                id="login-password"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="app-input"
                autoComplete="current-password"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? t('loading') : t('signIn')}
            </Button>
          </form>
          <p className="text-xs text-ink-400 text-center mt-4">{t('noPasswordYetNote')}</p>
        </div>

        {/* Right: Image Reel */}
        <div className="md:w-1/2 bg-ink-50 hidden md:flex items-center justify-center p-4">
          <div className="w-full aspect-[4/5] max-h-[500px] rounded-xl overflow-hidden">
            <ImageReel />
          </div>
        </div>
      </div>
    </div>
  );
}
