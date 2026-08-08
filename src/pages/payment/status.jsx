import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import api from '@/lib/api';

// Fixed: these keys used to be 'subscription_monthly'/'subscription_yearly'
// — stale names from before the Phase 2.5 tier migration that never
// actually matched payment.type (which has always been 'subscription',
// not split by billing cycle — see models/Payment.js). That meant this
// fallback text ("Your purchase") was silently showing for every single
// subscription payment. Also added 'listing_post', which didn't exist
// as a payment type until the trust/verification overhaul's posting
// model (Phase D).
const LABELS = {
  subscription: 'Subscription',
  priority_post: 'Bump to Top boost',
  listing_post: 'Boosted listing post',
};

export default function PaymentStatus() {
  const router = useRouter();
  const { paymentId } = router.query;
  const [status, setStatus] = useState('pending');
  const [type, setType] = useState(null);
  const [listingId, setListingId] = useState(null);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (!paymentId) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const { data } = await api.get(`/payments/razorpay/status/${paymentId}`);
        if (cancelled) return;
        setStatus(data.status);
        setType(data.type);
        setListingId(data.listingId);
        if (data.status === 'pending' && attempts < 8) {
          setTimeout(() => setAttempts((a) => a + 1), 2000);
        }
      } catch {
        if (!cancelled) setStatus('failed');
      }
    };
    poll();
    return () => { cancelled = true; };
  }, [paymentId, attempts]);

  return (
    <div className="max-w-md mx-auto p-8 text-center">
      {status === 'pending' && (
        <>
          <Spinner />
          <p className="text-ink-600 mt-2">Confirming your payment with Razorpay…</p>
        </>
      )}
      {status === 'success' && (
        <>
          <div className="text-5xl mb-3">✅</div>
          <h1 className="text-xl font-bold mb-1">Payment successful</h1>
          <p className="text-ink-600 mb-6">{LABELS[type] || 'Your purchase'} is now active.</p>
          {/* listing_post specifically needs a way to actually SEE what
              was just posted — a generic "go to dashboard" link would be
              a dead end after paying to post something. */}
          {type === 'listing_post' && listingId ? (
            <Link href={`/listing/${listingId}`}><Button className="w-full">View your listing</Button></Link>
          ) : (
            <Link href="/dashboard"><Button className="w-full">Go to dashboard</Button></Link>
          )}
        </>
      )}
      {status === 'failed' && (
        <>
          <div className="text-5xl mb-3">❌</div>
          <h1 className="text-xl font-bold mb-1">Payment failed</h1>
          <p className="text-ink-600 mb-6">Nothing was charged for this attempt. You can try again anytime.</p>
          <Link href="/dashboard"><Button variant="secondary" className="w-full">Back to dashboard</Button></Link>
        </>
      )}
    </div>
  );
}
