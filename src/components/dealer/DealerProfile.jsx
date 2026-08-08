import { useTranslation } from 'react-i18next';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import RatingDisplay from '@/components/rating/RatingDisplay';
import { useWishlistIds } from '@/hooks/useWishlistIds';
import ListingCard from '@/components/listing/ListingCard';
import { useAuthGate } from '@/context/AuthGateContext';
import { getEffectiveTier } from '@/lib/subscriptionTiers';
import Image from 'next/image';

export default function DealerProfile({ user, listings }) {
  const { t } = useTranslation();
  const { requireAuth } = useAuthGate();
  const { isDealerSaved, toggleDealer, signedIn } = useWishlistIds();
  if (!user) return null;
  const saved = isDealerSaved(user._id);

  const handleSaveDealer = () => {
    if (!signedIn) {
      requireAuth(() => toggleDealer(user._id));
      return;
    }
    toggleDealer(user._id);
  };

  return (
    <div className="p-4 max-w-3xl mx-auto">
      <div className="bg-white p-4 rounded-lg shadow-sm border mb-6 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="relative w-14 h-14 rounded-full overflow-hidden bg-ink-100 shrink-0">
            {user.profilePicture ? (
              <Image src={user.profilePicture} alt={user.name || 'dealer'} fill sizes="56px" className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-ink-400">👤</div>
            )}
          </div>
          <div>
          <h2 className="text-xl font-bold">{user.name || 'Dealer'}</h2>
          <p className="text-ink-600">{user.phoneNumber}</p>
          {/* Trust/verification overhaul, Phase C.2 — this profile header
              had no rating display at all before this fix, even though
              user.ratingSummary was already available here (this page
              derives `user` from the same populated seller field
              ListingCard reads from — see the fetch comment in
              pages/dealer/[id].jsx). Added right where a buyer looks
              first, before scrolling to any individual listing. */}
          <div className="mt-1.5">
            <RatingDisplay average={user.ratingSummary?.average} count={user.ratingSummary?.count} size="sm" />
          </div>
          {/* Not a raw user.subscription?.status === 'active' check —
              same stale-status fix already applied to ListingCard.jsx/
              ListingDetail.jsx/SavedItemsSection.jsx; this site had been
              missed until now. */}
          {getEffectiveTier(user).label !== null && (
            <Badge type="dealer" className="mt-2">{t('dealerBadge')}</Badge>
          )}
          {/* Trust/verification overhaul, Phase C.1 — same fix as
              ListingCard.jsx: the Pro Max badge (tier.badge/'pro_max')
              existed but was never shown anywhere a buyer actually looks,
              only on the dealer's own subscription page. Additive to the
              Dealer badge above, not a replacement. */}
          {getEffectiveTier(user).badge === 'pro_max' && (
            <Badge type="pro_max" className="mt-2 ml-1">✔ {t('proMax')}</Badge>
          )}
          {user.isIdentityVerified && (
            <Badge type="verified" className="mt-2 ml-1">✓ {t('verifiedBadge')}</Badge>
          )}
          </div>
        </div>
        <Button onClick={handleSaveDealer} variant={saved ? 'secondary' : 'primary'} className="!py-2 !px-4">
          {saved ? `✓ ${t('savedDealer')}` : t('saveDealer')}
        </Button>
      </div>
      <h3 className="font-semibold mb-3">{t('myListings')} ({listings?.length})</h3>
      {listings?.length === 0 ? (
        <p>{t('noListings')}</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {listings.map((v) => (
            // /listings/search always populates `seller` on each vehicle
            // (see api/listings/search.js) — this page even derives the
            // dealer's own profile info from it above — so ListingCard
            // has everything it needs directly from `v`.
            <ListingCard key={v._id} vehicle={v} />
          ))}
        </div>
      )}
    </div>
  );
}