import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import i18n, { restoreLanguage, SUPPORTED_LANGUAGES } from '@/lib/i18n';

const LANGUAGE_LABELS = { en: 'english', hi: 'hindi', bn: 'bengali' };
const LANGUAGE_SHORT = { en: 'EN', hi: 'HI', bn: 'বাং' };

export default function Header() {
  const { t } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);

  useEffect(() => {
    restoreLanguage();
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const selectLanguage = (lng) => {
    i18n.changeLanguage(lng);
    setLangOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-ink-100">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <img
            src="/brand/logo.png"
            alt="Company Logo"
            className="h-9 shadow-card object-cover"
          />
          <img
            src="/brand/logo-text.png"
            alt="Company Name"
            className="h-7 w-auto"
          />
        </Link>

        <div className="flex items-center gap-2">
          {/* Language switcher */}
          <div className="relative" ref={langRef}>
            <button
              onClick={() => setLangOpen((v) => !v)}
              className="flex items-center gap-1.5 text-sm font-semibold text-ink-700 bg-ink-100 hover:bg-ink-200 transition px-3 py-2 rounded-xl"
              aria-haspopup="listbox"
              aria-expanded={langOpen}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"/>
                <path d="M3 12h18M12 3c2.5 2.6 3.8 5.9 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.9-3.8-9s1.3-6.4 3.8-9Z" stroke="currentColor" strokeWidth="2"/>
              </svg>
              {LANGUAGE_SHORT[i18n.language] || 'EN'}
            </button>
            {langOpen && (
              <div
                role="listbox"
                className="absolute right-0 mt-2 w-40 bg-white rounded-xl shadow-popover border border-ink-100 py-1.5 animate-fade-in"
              >
                {SUPPORTED_LANGUAGES.map((lng) => (
                  <button
                    key={lng}
                    role="option"
                    aria-selected={i18n.language === lng}
                    onClick={() => selectLanguage(lng)}
                    className={`w-full text-left px-3.5 py-2 text-sm font-medium flex items-center justify-between hover:bg-ink-50 transition ${
                      i18n.language === lng ? 'text-brand-700' : 'text-ink-700'
                    }`}
                  >
                    {t(LANGUAGE_LABELS[lng])}
                    {i18n.language === lng && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M20 6 9 17l-5-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isAuthenticated ? (
            <>
              <Link
                href="/listing/new"
                className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-accent-500 hover:bg-accent-600 transition px-4 py-2 rounded-xl shadow-card"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
                </svg>
                {t('sell')}
              </Link>
              <Link href="/dashboard" className="hidden sm:inline text-sm font-semibold text-ink-700 hover:text-brand-700 transition px-2">
                {t('profile')}
              </Link>
              {user?.isAdmin && (
                <Link href="/admin" className="hidden sm:inline text-sm font-bold text-brand-700 hover:text-brand-800 transition px-2">
                  {t('admin')}
                </Link>
              )}
              <button
                onClick={logout}
                className="text-sm font-semibold text-ink-500 hover:text-red-600 transition px-2"
              >
                {t('logout')}
              </button>
            </>
          ) : (
            <Link
              href="/auth/login"
              className="text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 transition px-4 py-2 rounded-xl shadow-card"
            >
              {t('login')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
