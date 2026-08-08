import { useTranslation } from 'react-i18next';
import { getRatingLabel } from '@/lib/ratingLabel';

const LABEL_COLORS = {
  notGood: 'text-red-600',
  average: 'text-amber-600',
  good: 'text-emerald-600',
  excellent: 'text-emerald-700',
};

/**
 * Stars + numeric average + rating label + count, in one consistent
 * unit — used everywhere a seller's rating appears (trust/verification
 * overhaul, Phase C). Centralizing this stops the label logic from
 * being reimplemented slightly differently at each of the five places
 * a rating shows (ListingDetail via RatingWidget, SavedItemsSection,
 * compare.jsx, and the admin users/flagged-sellers pages).
 *
 * @param {Object} props
 * @param {number|null|undefined} props.average
 * @param {number} [props.count]
 * @param {'sm'|'xs'} [props.size] - xs for dense contexts (admin tables, compare rows), sm for the default card/detail size
 */
export default function RatingDisplay({ average, count = 0, size = 'sm' }) {
  const { t } = useTranslation();
  const textSize = size === 'xs' ? 'text-xs' : 'text-sm';

  if (!count || average == null) {
    return <span className={`text-ink-400 ${textSize}`}>{t('noRatingsYet')}</span>;
  }

  const label = getRatingLabel(average);

  return (
    <span className={`inline-flex items-center gap-1.5 ${textSize}`}>
      <span className="text-amber-500 font-semibold">★ {average.toFixed(1)}</span>
      <span className={`font-medium ${LABEL_COLORS[label]}`}>{t(`ratingLabel_${label}`)}</span>
      <span className="text-ink-400">({count})</span>
    </span>
  );
}
