import ListingForm from '@/components/listing/ListingForm';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';

// Account-approval status screens (trust/verification overhaul) — shown
// INSTEAD of the posting form, not as an error after someone fills the
// whole thing out and submits. The API (/api/listings POST) still
// enforces this independently — this is purely a better front-end
// experience layered on top of a check that already exists server-side.
function StatusScreen({ title, body, showEditProfile }) {
  const { t } = useTranslation();
  return (
    <div className="max-w-md mx-auto p-6 text-center mt-10">
      <p className="text-4xl mb-3">⏳</p>
      <h1 className="text-lg font-bold text-ink-900 mb-2">{title}</h1>
      <p className="text-sm text-ink-500 mb-4">{body}</p>
      {showEditProfile && (
        <Link href="/complete-profile" className="text-brand-700 font-medium text-sm">
          {t('completeProfileLink')}
        </Link>
      )}
    </div>
  );
}

export default function NewListing() {
  const { isAuthenticated, loading, user } = useAuth();
  const { t } = useTranslation();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [isAuthenticated, loading]);

  if (loading || !isAuthenticated || !user) return null;

  if (user.accountStatus === 'incomplete') {
    return (
      <StatusScreen
        title={t('profileIncompleteTitle')}
        body={t('profileIncompleteBody')}
        showEditProfile
      />
    );
  }
  if (user.accountStatus === 'pending_review') {
    return <StatusScreen title={t('awaitingApprovalTitle')} body={t('awaitingApprovalBody')} />;
  }
  if (user.accountStatus === 'rejected') {
    return <StatusScreen title={t('accountRejectedTitle')} body={t('accountRejectedBody')} />;
  }

  return <ListingForm />;
}