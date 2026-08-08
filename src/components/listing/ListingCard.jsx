import Link from 'next/link';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import Badge from '@/components/ui/Badge';
import RatingDisplay from '@/components/rating/RatingDisplay';
import { useWishlistIds } from '@/hooks/useWishlistIds';
import { useCompare } from '@/context/CompareContext';
import { useRouter } from 'next/router';
import { getEffectiveTier } from '@/lib/subscriptionTiers';
import { useAuthGate } from '@/context/AuthGateContext';

export default function ListingCard({ vehicle, imagePriority = false }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { requireAuth } = useAuthGate();
  const seller = vehicle.seller || {};
  // Not a raw seller.subscription?.status === 'active' check — that can
  // lag behind reality until the admin-panel lazy-expiry sweep runs (see
  // /api/admin/users/index.js). getEffectiveTier() re-checks expiresAt
  // itself, so a seller whose subscription actually lapsed never still
  // shows the dealer badge just because the stored status field hasn't
  // caught up yet.
  const tier = getEffectiveTier(seller);
  const isDealer = tier.label !== null;
  const isProMax = tier.badge === 'pro_max';
  const { isVehicleSaved, toggleVehicle, signedIn } = useWishlistIds();
  const saved = isVehicleSaved(vehicle._id);
  const { ids: compareIds, toggle: toggleCompare, maxCompare } = useCompare();
  const isComparing = compareIds.includes(vehicle._id);
  const compareDisabled = !isComparing && compareIds.length >= maxCompare;

  // Browsing/searching stays fully open — this is the one gate: opening
  // a specific listing's detail page requires being signed in. Rather
  // than let the Link navigate and then bounce the person back out
  // (which very briefly changes the URL before yanking them away — a
  // worse experience), the click itself is intercepted: signed-in users
  // navigate immediately as normal; signed-out users see the login
  // popup and get sent to this exact listing automatically the moment
  // they log in, via requireAuth's resume callback.
  const handleCardClick = (e) => {
    e.preventDefault();
    requireAuth(() => router.push(`/listing/${vehicle._id}`));
  };

  const handleSaveClick = (e) => {
    e.preventDefault(); // don't navigate to the listing when tapping the save icon
    e.stopPropagation();
    if (!signedIn) {
      requireAuth(() => toggleVehicle(vehicle._id));
      return;
    }
    toggleVehicle(vehicle._id);
  };

  const handleCompareClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (compareDisabled) return;
    toggleCompare(vehicle._id);
  };

  return (
    <Link href={`/listing/${vehicle._id}`} onClick={handleCardClick} className="group block">
      <div className="app-card overflow-hidden hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-200">
        <div className="relative h-44 sm:h-48 bg-ink-100">
          {vehicle.images?.[0] ? (
            <Image
              src={vehicle.images[0].url}
              alt={vehicle.brand}
              fill
              className="object-cover"
              // Card grids are 2-up on mobile, 3-up from md — this tells
              // next/image roughly how much of the viewport width one
              // card image actually occupies at each breakpoint, so it
              // requests an appropriately-sized file instead of always
              // fetching a full-width image on a half-width slot.
              sizes="(max-width: 768px) 50vw, 33vw"
              priority={imagePriority}
              loading={imagePriority ? 'eager' : 'lazy'}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-ink-300 text-3xl">🚘</div>
          )}
          <div className="absolute top-2 left-2 flex gap-1">
            <Badge type={isDealer ? 'dealer' : 'individual'}>
              {isDealer ? t('dealerBadge') : t('individualBadge')}
            </Badge>
            {/* Trust/verification overhaul, Phase C.1 — "these will show
                together where relevant (a dealer can be both Verified and
                Pro Max)" was the explicit spec, but tier.badge/'pro_max'
                (already defined in subscriptionTiers.js and already used
                on the dealer's OWN subscription-management pages) was
                never actually surfaced on the buyer-facing card, so a Pro
                Max dealer's listings looked identical to a plain Dealer's.
                Additive, not a replacement for the Dealer badge above —
                a regular Trial/Pro dealer still shows exactly as before. */}
            {isProMax && <Badge type="pro_max">✔ {t('proMax')}</Badge>}
            {seller.isIdentityVerified && <Badge type="verified">✓ {t('verifiedBadge')}</Badge>}
          </div>
          {vehicle.isFeatured && (
            <div className="absolute top-2 right-2">
              <Badge type="featured">★ {t('featured')}</Badge>
            </div>
          )}
          <button
            type="button"
            onClick={handleSaveClick}
            aria-label={saved ? t('savedToWishlist') : t('saveToWishlist')}
            aria-pressed={saved}
            className="absolute bottom-2 left-2 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-sm hover:scale-105 transition"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? '#ef4444' : 'none'} xmlns="http://www.w3.org/2000/svg">
              <path d="M12 21s-6.7-4.35-9.3-8.1C1 10.2 1.5 6.6 4.6 5.1c2.2-1.05 4.4-.15 5.9 1.7 1.5-1.85 3.7-2.75 5.9-1.7 3.1 1.5 3.6 5.1 1.9 7.8C18.7 16.65 12 21 12 21z"
                stroke={saved ? '#ef4444' : '#78716c'} strokeWidth="1.8" strokeLinejoin="round"/>
            </svg>
          </button>
          <div className="absolute bottom-2 right-2 bg-ink-950/80 text-white px-2.5 py-1 text-sm font-bold rounded-lg">
            ₹{vehicle.price?.toLocaleString()}
          </div>
        </div>
        <label
          onClick={handleCompareClick}
          className={`flex items-center gap-1.5 px-3 pt-2 text-xs select-none ${compareDisabled ? 'text-ink-300 cursor-not-allowed' : 'text-ink-500 cursor-pointer hover:text-ink-700'}`}
        >
          <input
            type="checkbox"
            checked={isComparing}
            readOnly
            disabled={compareDisabled}
            className="rounded border-ink-300"
          />
          {t('addToCompare')}
        </label>
        <div className="p-3.5">
          <div className="mb-2 flex items-center gap-2">
            <div className="relative w-7 h-7 rounded-full overflow-hidden bg-ink-100 shrink-0">
              {seller.profilePicture ? (
                <Image src={seller.profilePicture} alt={seller.name || 'seller'} fill sizes="28px" className="object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[10px] text-ink-400">👤</div>
              )}
            </div>
            <p className="text-xs text-ink-600 truncate">{seller.name || 'Seller'}</p>
          </div>
          <h3 className="font-bold text-ink-900 truncate group-hover:text-brand-700 transition">
            {vehicle.brand} {vehicle.model} ({vehicle.year})
          </h3>
          {/* Trust/verification overhaul, Phase C.2 — the rating label
              belongs "wherever a rating currently shows," but this card
              had no rating display at all (stars or otherwise) before
              this fix, even though seller.ratingSummary was already being
              fetched by listings/search.js and simply never rendered.
              'xs' size to fit this card's tight vertical space. */}
          <div className="mt-1">
            <RatingDisplay average={seller.ratingSummary?.average} count={seller.ratingSummary?.count} size="xs" />
          </div>
          <p className="text-sm text-ink-500 mt-1 flex items-center gap-1">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 8v4l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"/>
            </svg>
            {vehicle.kmsDriven?.toLocaleString()} {t('km')}
          </p>
          {vehicle.district && <p className="text-xs text-ink-400 mt-1">{vehicle.district}</p>}
        </div>
      </div>
    </Link>
  );
}
