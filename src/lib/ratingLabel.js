// Single source of truth for the rating label shown alongside stars
// everywhere a seller's average rating appears — trust/verification
// overhaul, Phase C. Matches the exact scale requested: below 3 "Not
// Good", 3 "Average", 4 "Good", 5 "Excellent". Centralized here (rather
// than each display site inventing its own thresholds) so the scale
// can only ever be defined once — the same reasoning
// lib/subscriptionTiers.js and lib/profileCompletion.js already follow
// for their own single-source values.
//
// Deliberately keyed on Math.floor-style bucketing, not rounding — a
// 3.9 average should read "Average" (barely, since it's not yet a
// genuine 4), not get rounded up into "Good" it hasn't earned. Below 3
// covers everything from 1.0 up to (but not including) 3.0 as a single
// "Not Good" band, per the product spec's exact wording ("below 3 not
// good").
export function getRatingLabel(average) {
  if (average == null) return null;
  if (average < 3) return 'notGood';
  if (average < 4) return 'average';
  if (average < 5) return 'good';
  return 'excellent'; // average === 5 exactly (ratings are capped at 5, see Rating model)
}
