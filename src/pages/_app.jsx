import Head from 'next/head';
import { useRouter } from 'next/router';
import '@/styles/globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { AuthGateProvider } from '@/context/AuthGateContext';
import { CompareProvider } from '@/context/CompareContext';
import Layout from '@/components/layout/Layout';
import AIChatWidget from '@/components/ai/AIChatWidget';
import NotificationsInit from '@/components/notifications/NotificationsInit';
import ServiceAreaGate from '@/components/gating/ServiceAreaGate';
import CompareBar from '@/components/compare/CompareBar';
import AuthGateModal from '@/components/auth/AuthGateModal';
import '@/lib/i18n'; // init i18next

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();
  // Trust & Verification Overhaul, Phase E — the admin panel needs to read
  // as its own console, not the buyer/dealer marketplace with a few extra
  // tabs. Every /admin/* page already wraps its own content in
  // <AdminLayout> (its sidebar, its chrome — see components/admin/
  // AdminLayout.jsx), so the one thing left is making sure THIS file
  // doesn't paper over that by sandwiching it inside the consumer site's
  // header/footer/bottom-nav and floating widgets that make no sense for
  // an internal ops tool (an AI shopping assistant bubble, a vehicle
  // compare tray, a "you're outside our service area" gate meant for
  // buyers standing in the wrong district). Checked via the route rather
  // than a prop so it holds even if a new /admin page is added later
  // without anyone remembering to opt in.
  const isAdminRoute = router.pathname.startsWith('/admin');

  return (
    <AuthProvider>
      {/* viewport/theme-color moved here from _document.js's <Head> —
          in the Pages Router (which this project uses, confirmed by the
          presence of _document.js itself), Next.js specifically warns
          when a viewport meta tag is placed in _document.js and wants it
          rendered per-request via next/head instead, which is what
          fixes the "viewport meta tags should not be used in
          _document.js" warning that was firing on every request. */}
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Admin's theme-color matches its own dark console shell
            (see AdminLayout) rather than the marketplace's navy brand
            color, so even the mobile browser chrome reads as a
            different, staff-only surface. */}
        <meta name="theme-color" content={isAdminRoute ? '#101017' : '#123F63'} />
      </Head>
      {/* AuthGateProvider needs useAuth(), so it has to sit inside
          AuthProvider — but wraps everything else so requireAuth() is
          callable from any page or component in the tree. Kept wrapping
          admin routes too, even though nothing admin-side calls
          requireAuth() today (admin's own gate is AdminLayout checking
          user.isAdmin directly) — this is just a context provider with
          no visual output, so there's no cost to leaving it in place,
          and it avoids a second, divergent provider tree to maintain. */}
      <AuthGateProvider>
        <CompareProvider>
          {isAdminRoute ? (
            <Component {...pageProps} />
          ) : (
            <Layout>
              <ServiceAreaGate>
                <Component {...pageProps} />
              </ServiceAreaGate>
            </Layout>
          )}
          <NotificationsInit />
          {!isAdminRoute && (
            <>
              <AIChatWidget />
              <CompareBar />
              <AuthGateModal />
            </>
          )}
          {isAdminRoute && null}
        </CompareProvider>
      </AuthGateProvider>
    </AuthProvider>
  );
}