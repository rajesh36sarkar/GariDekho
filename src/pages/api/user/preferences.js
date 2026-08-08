import { authenticate } from '@/middleware/auth';
import User from '@/models/User';
import { VEHICLE_TYPES, BRANDS, HOW_HEARD_SOURCES } from '@/lib/constants';
import { sendApiError } from '@/lib/apiError';

const PURPOSE_VALUES = ['buy', 'sell', 'both'];

// Powers both "save my answers" and "skip" from PreferencesPopup.jsx — a
// skip is just a save with empty/blank values, which still sets
// completedAt so the popup doesn't show again (see User.js SECTION 3:
// "absence of this is what 'hasn't been asked yet' means").
const handler = async (req, res) => {
  if (req.method !== 'PUT') return res.status(405).end();

  const { vehicleTypes, brands, minBudget, maxBudget, purpose, howHeard, wantsToSell } = req.body;

  // Silently drop anything that isn't a real option rather than erroring —
  // this is a soft personalization signal, not a field worth blocking a
  // save over if the client sends something stale.
  const cleanTypes = Array.isArray(vehicleTypes) ? vehicleTypes.filter((t) => VEHICLE_TYPES.includes(t)) : [];
  const cleanBrands = Array.isArray(brands) ? brands.filter((b) => BRANDS.includes(b)) : [];
  const cleanPurpose = PURPOSE_VALUES.includes(purpose) ? purpose : undefined;
  const cleanHowHeard = HOW_HEARD_SOURCES.includes(howHeard) ? howHeard : null;
  // wantsToSell is a tri-state from the user's point of view (yes / no /
  // skipped-so-unknown) — only coerce to a real boolean when the client
  // actually sent one, otherwise leave it null rather than defaulting to
  // false, which would incorrectly read as an explicit "no".
  const cleanWantsToSell = typeof wantsToSell === 'boolean' ? wantsToSell : null;

  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.preferences = {
    vehicleTypes: cleanTypes,
    brands: cleanBrands,
    minBudget: minBudget != null ? Number(minBudget) : null,
    maxBudget: maxBudget != null ? Number(maxBudget) : null,
    purpose: cleanPurpose,
    howHeard: cleanHowHeard,
    wantsToSell: cleanWantsToSell,
    completedAt: new Date(),
  };
  await user.save({ validateModifiedOnly: true });

  res.json({ preferences: user.preferences });
};

export default authenticate(async (req, res) => {
  try {
    return await handler(req, res);
  } catch (error) {
    return sendApiError(res, error, 'user/preferences');
  }
});
