import { useState } from 'react';
import Head from 'next/head';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Spinner from '@/components/ui/Spinner';

// ---------------------------------------------------------------------
// Nav structure — grouped instead of a flat tab strip, on purpose: a
// console someone works inside all day should read as a set of rooms
// ("Trust & Users", "Listings & Marketing", "Operations"), not a row of
// buttons. Every entry keeps the exact `href`/`roles` pairing that was
// here before this file became a sidebar — only the presentation and
// grouping changed. 'ceo' is always implicitly included in every group
// (see the filter in AdminLayout below), matching the backend RBAC
// rules in middleware/adminAuth.js — this is what makes each admin's
// portal actually look different, not just enforce different
// permissions behind the scenes.
// ---------------------------------------------------------------------
const NAV_GROUPS = [
  {
    group: null, // ungrouped — sits directly under the console header
    items: [
      { href: '/admin', label: 'Overview', roles: ['marketing', 'accounts'] },
    ],
  },
  {
    group: 'Trust & Users',
    items: [
      { href: '/admin/account-approvals', label: 'Account Approvals', roles: ['accounts'] },
      { href: '/admin/users', label: 'Users', roles: ['accounts'] },
      { href: '/admin/flagged-sellers', label: 'Flagged Sellers', roles: ['accounts'] },
      { href: '/admin/reported-reviews', label: 'Reported Reviews', roles: ['accounts'] },
    ],
  },
  {
    group: 'Listings & Marketing',
    items: [
      { href: '/admin/listings', label: 'Listings', roles: ['marketing'] },
      { href: '/admin/duplicate-listings', label: 'Duplicate Listings', roles: ['accounts'] },
      { href: '/admin/marketing', label: 'Marketing', roles: ['marketing'] },
    ],
  },
  {
    group: 'Operations',
    items: [
      { href: '/admin/accounts', label: 'Accounts', roles: ['accounts'] },
      { href: '/admin/service-areas', label: 'Service Areas', roles: ['marketing', 'accounts'] },
      { href: '/admin/city-requests', label: 'City Requests', roles: ['marketing', 'accounts'] },
    ],
  },
  {
    group: 'Admin',
    items: [
      { href: '/admin/admins', label: 'Admin Team', roles: [] }, // ceo-only, nobody else
    ],
  },
];

const ROLE_LABELS = { ceo: 'CEO', marketing: 'Marketing', accounts: 'Accounts & Management' };

function MenuIcon(p) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function CloseIcon(p) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function ExitIcon(p) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...p}>
      <path d="M9 5l-6 7 6 7M4 12h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The console's own nav — used by both the permanent desktop sidebar and
 * the mobile slide-in drawer, so the two never drift out of sync with
 * each other.
 */
function ConsoleNav({ groups, pathname, onNavigate }) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.group && (
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500 px-3 mb-1.5">
              {g.group}
            </p>
          )}
          <div className="space-y-0.5">
            {g.items.map((tab) => {
              const active = pathname === tab.href;
              return (
                <Link key={tab.href} href={tab.href} onClick={onNavigate}>
                  <span
                    className={`flex items-center pl-[10px] pr-3 py-2 text-sm font-medium rounded-r-md border-l-2 transition-colors ${
                      active
                        ? 'border-accent-500 bg-ink-800 text-white'
                        : 'border-transparent text-ink-400 hover:bg-ink-900 hover:text-ink-100'
                    }`}
                  >
                    {tab.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export default function AdminLayout({ children }) {
  const { user, loading, isAuthenticated } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading) return <Spinner />;

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-950 p-8">
        <div className="max-w-md w-full text-center bg-white rounded-2xl p-8 shadow-popover">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-400 mb-3">GariDekho — Ops Console</p>
          <p className="mb-4 text-ink-700">You need to log in to view this page.</p>
          <Link href="/auth/login" className="text-brand-600 font-semibold">Go to login</Link>
        </div>
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-950 p-8">
        <div className="max-w-md w-full text-center bg-white rounded-2xl p-8 shadow-popover">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-400 mb-3">GariDekho — Ops Console</p>
          <h1 className="text-xl font-bold mb-2">Admin access required</h1>
          <p className="text-ink-600 mb-4">Your account doesn&apos;t have admin permissions.</p>
          <Link href="/dashboard" className="text-brand-600 font-semibold">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  const isCeo = user.adminRole === 'ceo';
  const visibleGroups = NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((tab) => isCeo || tab.roles.includes(user.adminRole)) }))
    .filter((g) => g.items.length > 0);

  const activeLabel = visibleGroups
    .flatMap((g) => g.items)
    .find((tab) => tab.href === router.pathname)?.label;

  const sidebarHeader = (
    <div className="px-4 pt-5 pb-4 border-b border-ink-800">
      <div className="flex items-center gap-2">
        <span className="text-white font-extrabold text-lg tracking-tight">GariDekho</span>
      </div>
      <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-accent-400 mt-0.5">Ops Console</p>
    </div>
  );

  const sidebarFooter = (
    <div className="border-t border-ink-800 p-3">
      <div className="px-2 py-2 mb-1">
        <p className="text-sm font-semibold text-white truncate">{user.name || user.email}</p>
        <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-ink-800 text-accent-300 border border-ink-700">
          {ROLE_LABELS[user.adminRole] || 'Admin'}
        </span>
      </div>
      <Link href="/dashboard">
        <span className="flex items-center gap-2 px-2 py-2 text-sm font-medium text-ink-400 hover:text-white rounded-md hover:bg-ink-900 transition-colors">
          <ExitIcon /> Exit to site
        </span>
      </Link>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink-50">
      <Head>
        <title>{activeLabel ? `${activeLabel} · GariDekho Admin` : 'GariDekho Admin'}</title>
      </Head>

      {/* Desktop: permanent sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 flex-col bg-ink-950 z-30">
        {sidebarHeader}
        <ConsoleNav groups={visibleGroups} pathname={router.pathname} />
        {sidebarFooter}
      </aside>

      {/* Mobile: slim top bar + slide-in drawer */}
      <div className="md:hidden sticky top-0 z-40 flex items-center justify-between bg-ink-950 px-4 h-14">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open admin menu"
          className="text-white -ml-1 p-1"
        >
          <MenuIcon />
        </button>
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent-400">
          {activeLabel || 'Ops Console'}
        </span>
        <span className="w-6" /> {/* balances the hamburger so the label stays centered */}
      </div>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[80vw] flex flex-col bg-ink-950 h-full">
            <div className="flex items-center justify-between px-4 pt-5 pb-4 border-b border-ink-800">
              <div>
                <span className="text-white font-extrabold text-lg tracking-tight">GariDekho</span>
                <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-accent-400 mt-0.5">Ops Console</p>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close admin menu" className="text-ink-400 hover:text-white p-1">
                <CloseIcon />
              </button>
            </div>
            <ConsoleNav groups={visibleGroups} pathname={router.pathname} onNavigate={() => setMobileOpen(false)} />
            {sidebarFooter}
          </aside>
        </div>
      )}

      {/* Content */}
      <div className="md:pl-64">
        <div className="max-w-6xl mx-auto p-4 md:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
