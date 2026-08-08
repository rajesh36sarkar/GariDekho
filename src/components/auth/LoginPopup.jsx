import { useTranslation } from 'react-i18next';
import Link from 'next/link';

export default function LoginPopup({ isOpen }) {
  const { t } = useTranslation();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="app-card w-full max-w-sm p-8 text-center shadow-popover animate-slide-up">
        <div className="w-16 h-14 rounded-2xl bg-accent-50 text-accent-600 flex items-center justify-center mx-auto mb-4 text-2xl">
          <img src="/brand/logo2.png" alt="Company Logo" className=" h-12 shadow-card object-cover" />
        </div>
        <h2 className="text-xl font-extrabold text-ink-900 mb-2">{t('loginPopupTitle')}</h2>
        <p className="text-ink-500 text-sm mb-6">{t('loginPopupSubtitle')}</p>
        <Link
          href="/auth/login"
          className="inline-flex w-full items-center justify-center gap-2 bg-brand-600 text-white py-3 rounded-xl font-semibold hover:bg-brand-700 transition shadow-card"
        >
          {t('loginPopupCta')}
        </Link>
      </div>
    </div>
  );
}
