import { useTranslation } from 'react-i18next';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useState } from 'react';
import Image from 'next/image';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { useRouter } from 'next/router';
import RatingWidget from '@/components/rating/RatingWidget';
import { PRIORITY_POST } from '@/lib/constants';
import { openRazorpayCheckout } from '@/lib/razorpayCheckout';
import { getEffectiveTier } from '@/lib/subscriptionTiers';
import ChatThread from '@/components/chat/ChatThread';

export default function ListingDetail({ vehicle, onDelete }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [boosting, setBoosting] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const seller = vehicle.seller || {};
  // Not a raw seller.subscription?.status === 'active' check — see the
  // identical fix and reasoning in ListingCard.jsx.
  const tier = getEffectiveTier(seller);
  const isDealer = tier.label !== null;
  const isProMax = tier.badge === 'pro_max';
  const isOwner = user?._id === seller._id;
  const isBoosted = !!(vehicle.priorityBoost?.active && new Date(vehicle.priorityBoost.expiresAt) > new Date());

  // Fire-and-forget on purpose (unlike matchSavedSearches in listings/index.js,
  // which is awaited): this is a background CRM record for the dealer, not
  // something the buyer is waiting on — awaiting it here would add a visible
  // delay before the tel:/wa.me link opens for no benefit to the person
  // clicking. The endpoint itself silently no-ops for non-dealer sellers,
  // a signed-out visitor, or the seller previewing their own listing, so
  // it's always safe to call without checking those cases here first.
  const trackLead = (contactMethod) => {
    if (!user) return; // leads require an identified buyer — see Lead model comment
    api.post('/leads', { vehicleId: vehicle._id, contactMethod }).catch(() => {
      // Never let a CRM-tracking hiccup interfere with the buyer's actual
      // Call/WhatsApp action, which has already happened by this point.
    });
  };

  const handleWhatsApp = () => {
    const message = encodeURIComponent(
      `Hi, I'm interested in your ${vehicle.brand} ${vehicle.model} (₹${vehicle.price}). Is it still available?`
    );
    window.open(`https://wa.me/91${seller.phoneNumber}?text=${message}`, '_blank');
    trackLead('whatsapp');
  };

  const handleCall = () => {
    window.open(`tel:+91${seller.phoneNumber}`, '_self');
    trackLead('call');
  };

  const handleDelete = async () => {
    await api.delete(`/listings/${vehicle._id}`);
    setShowDeleteModal(false);
    if (onDelete) onDelete();
    router.push('/');
  };

  const handleBoost = async () => {
    setBoosting(true);
    try {
      const { data } = await api.post('/payments/razorpay/initiate', { type: 'priority_post', listingId: vehicle._id });

      await openRazorpayCheckout({
        order: data,
        name: 'GariDekho',
        onSuccess: async (result) => {
          try {
            await api.post('/payments/razorpay/verify', { paymentId: data.paymentId, ...result });
            router.push(`/payment/status?paymentId=${data.paymentId}`);
          } catch (err) {
            alert(err.response?.data?.error || 'Could not confirm payment. Please check your dashboard in a moment.');
            setBoosting(false);
          }
        },
        onDismiss: () => setBoosting(false),
      });
    } catch (err) {
      alert(err.response?.data?.error || 'Could not start payment. Please try again.');
      setBoosting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          {vehicle.images?.map((img, idx) => (
            <div key={idx} className="relative w-full h-64 rounded-lg overflow-hidden bg-ink-100">
              <Image
                src={img.url}
                fill
                className="object-cover"
                loading="lazy"
                alt={`${vehicle.brand} ${idx + 1}`}
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>
          ))}
        </div>
        <div>
          <h1 className="text-2xl font-bold">{vehicle.brand} {vehicle.model}</h1>
          <div className="mt-3 flex items-center gap-2">
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-ink-100">
              {seller.profilePicture ? (
                <Image src={seller.profilePicture} alt={seller.name || 'seller'} fill sizes="40px" className="object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-ink-400">👤</div>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-900">{seller.name || 'Seller'}</p>
              <p className="text-xs text-ink-500">{seller.phoneNumber || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <Badge type={isDealer ? 'dealer' : 'individual'}>
              {isDealer ? t('dealerBadge') : t('individualBadge')}
            </Badge>
            {/* Trust/verification overhaul, Phase C.1 — same fix as
                ListingCard.jsx/DealerProfile.jsx: surfaces the existing
                tier.badge === 'pro_max' on the buyer-facing detail page
                too, additive to the Dealer badge, not replacing it. */}
            {isProMax && <Badge type="pro_max">✔ {t('proMax')}</Badge>}
            {seller.isIdentityVerified && <Badge type="verified">✓ {t('verifiedBadge')}</Badge>}
            {isBoosted && <Badge type="featured">★ Boosted</Badge>}
          </div>
          <div className="mt-4 space-y-2 text-lg">
            <p><span className="font-semibold">{t('price')}:</span> ₹{vehicle.price?.toLocaleString()}</p>
            <p><span className="font-semibold">{t('yearOfManufacture')}:</span> {vehicle.year}</p>
            <p><span className="font-semibold">{t('kmsDriven')}:</span> {vehicle.kmsDriven?.toLocaleString()} {t('km')}</p>
            <p><span className="font-semibold">{t('vehicleType')}:</span> {t(vehicle.vehicleType)}</p>
          </div>
          <p className="mt-4 text-ink-700">{vehicle.description}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={handleWhatsApp} variant="success">{t('whatsapp')}</Button>
            <Button onClick={handleCall} variant="primary">{t('call')}</Button>
            {/* Chat is dealer-only (same reasoning as Lead/leads) and
                requires a signed-in non-owner — a seller previewing
                their own listing has no one to chat with, and an
                anonymous visitor has no account for a thread to belong
                to. */}
            {isDealer && !isOwner && user && (
              <Button onClick={() => setShowChat((s) => !s)} variant="secondary">
                💬 {showChat ? t('hideChat') : t('chat')}
              </Button>
            )}
          </div>
          {showChat && isDealer && !isOwner && user && (
            <div className="mt-3">
              <ChatThread vehicleId={vehicle._id} dealerName={seller.name} />
            </div>
          )}
          {isOwner && (
            <div className="mt-4 flex flex-wrap gap-3 items-center">
              <Button variant="danger" onClick={() => setShowDeleteModal(true)}>{t('delete')}</Button>
              {!isBoosted ? (
                <Button variant="accent" onClick={handleBoost} disabled={boosting}>
                  {boosting ? 'Redirecting…' : `★ Boost to Top — ₹${PRIORITY_POST.amount} / ${PRIORITY_POST.days}d`}
                </Button>
              ) : (
                <span className="text-sm text-yellow-700 font-medium">
                  ★ Boosted until {new Date(vehicle.priorityBoost.expiresAt).toLocaleDateString()}
                </span>
              )}
            </div>
          )}
          {!isOwner && user && (
            <RatingWidget sellerId={seller._id} listingId={vehicle._id} currentAverage={seller.ratingSummary?.average} currentCount={seller.ratingSummary?.count} />
          )}
        </div>
      </div>
      <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)}>
        <p className="mb-4">{t('deleteConfirm')}</p>
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={() => setShowDeleteModal(false)}>{t('cancel')}</Button>
          <Button variant="danger" onClick={handleDelete}>{t('delete')}</Button>
        </div>
      </Modal>
    </div>
  );
}