import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { useUnreadMessageCount } from '@/hooks/useUnreadMessageCount';

const HomeIcon = (p) => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
    <path d="M4 11.5 12 4l8 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M6 10v9a1 1 0 0 0 1 1h3v-5a2 2 0 0 1 2-2v0a2 2 0 0 1 2 2v5h3a1 1 0 0 0 1-1v-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);
const SellIcon = (p) => (
  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
    <circle cx="12" cy="12" r="10" fill="currentColor"/>
    <path d="M12 8v8M8 12h8" stroke="white" strokeWidth="2.2" strokeLinecap="round"/>
  </svg>
);
    const ProfileIcon = (p) => (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
        <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="2"/>
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    );

export default function BottomNav() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const unreadCount = useUnreadMessageCount();

  const isActive = (path) => router.pathname === path;

  const tabs = [
    { href: '/', label: t('home'), icon: HomeIcon, active: isActive('/') },
    {
      href: isAuthenticated ? '/listing/new' : '/auth/login',
      label: t('sell'),
      icon: SellIcon,
      active: isActive('/listing/new'),
      isCta: true,
    },
    {
      href: isAuthenticated ? '/dashboard' : '/auth/login',
      label: t('profile'),
      icon: ProfileIcon,
      active: isActive('/dashboard'),
      // Messages live inside the dashboard (see MessagesSection.jsx) —
      // there's no separate nav tab for them (only 3 slots, and adding a
      // 4th would crowd this on narrow phones), so the unread signal
      // surfaces here instead, on the tab that actually leads there.
      badge: unreadCount > 0 ? unreadCount : null,
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-ink-100 pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around h-16">
        {tabs.map(({ href, label, icon: Icon, active, isCta, badge }) => (
          <Link
            key={label}
            href={href}
            className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-xs font-semibold transition ${
              isCta ? 'text-accent-600' : active ? 'text-brand-700' : 'text-ink-400'
            }`}
          >
            <span className="relative">
              <Icon />
              {badge && (
                <span className="absolute -top-1 -right-2 bg-red-600 text-white text-[9px] font-bold rounded-full min-w-[15px] h-[15px] flex items-center justify-center px-1">
                  {badge > 9 ? '9+' : badge}
                </span>
              )}
            </span>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
