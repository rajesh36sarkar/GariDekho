import Link from 'next/link';
import { useTranslation } from 'react-i18next';

const LINKS = [
  { href: '/about', label: 'About' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
];

export default function Footer() {
  const { t } = useTranslation();
  return (
    // Was `hidden md:block` — completely unreachable on mobile, this
    // app's primary target device, which meant there was no path to
    // About/Terms/Privacy/FAQ (or anything else the footer might ever
    // hold) from a phone at all. Visible on every breakpoint now; the
    // BottomNav's fixed positioning doesn't overlap this since the
    // footer sits in normal document flow above it, not fixed itself.
    <footer className="bg-white border-t border-ink-100 mt-10 pb-16 md:pb-0">
      <div className="max-w-6xl mx-auto px-4 py-6 text-center">
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mb-3 text-xs">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-ink-500 hover:text-brand-700 font-medium">
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="text-xs text-ink-400">
          © {new Date().getFullYear()} {t('appName')}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
