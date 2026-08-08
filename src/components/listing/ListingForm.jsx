import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { getUploadSignature, uploadImageToCloudinary } from '@/lib/cloudinary';
import Button from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { getEffectiveTier } from '@/lib/subscriptionTiers';
import { useRouter } from 'next/router';
import useLocation from '@/hooks/useLocation';
import { VEHICLE_TYPES, BRANDS, PRIORITY_POST } from '@/lib/constants';
import { openRazorpayCheckout } from '@/lib/razorpayCheckout';

export default function ListingForm() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const { location } = useLocation();
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [suggestedTitle, setSuggestedTitle] = useState(null);
  const [genError, setGenError] = useState(null);
  const [form, setForm] = useState({
    vehicleType: 'bike',
    brand: '',
    model: '',
    year: '',
    kmsDriven: '',
    price: '',
    description: '',
    images: [],
    visibility: 'both',
  });
  // Only individuals choose free-vs-boosted at posting time — a dealer's
  // posting is governed entirely by their subscription tier (see
  // lib/subscriptionTiers.js), not the monthly free-post allowance,
  // which is individual-seller-only (see lib/freePostAllowance.js).
  const [postType, setPostType] = useState('free');
  const [payingForPost, setPayingForPost] = useState(false);
  const [postingStatus, setPostingStatus] = useState(null); // { freePostsRemaining, maxPhotos, ... } from the server, see posting-status.js

  useEffect(() => {
    api.get('/listings/posting-status').then(({ data }) => {
      setPostingStatus(data);
      // If there's no free post left this month, default the choice to
      // boosted rather than leaving 'free' selected and pointed at a
      // path that will just 402 on submit — the UI should already
      // reflect reality before the person even tries.
      if (!data.isDealer && data.freePostsRemaining === 0) {
        setPostType('boosted');
      }
    }).catch(() => { /* form still usable; submit will surface any real error */ });
  }, []);

  const isDealer = user?.role === 'dealer';
  const tier = getEffectiveTier(user);
  const maxPhotos = tier.maxPhotos;
  const hasAiTools = tier.features.aiTools;

  const handleGenerateDescription = async () => {
    if (!hasAiTools) {
      setGenError(t('aiToolsNeedUpgrade'));
      return;
    }
    if (!form.vehicleType || !form.brand) {
      setGenError(t('aiGenerateNeedsBrand'));
      return;
    }
    setGenerating(true);
    setGenError(null);
    try {
      const { data } = await api.post('/dealer/ai/generate-description', {
        vehicleType: form.vehicleType,
        brand: form.brand,
        model: form.model,
        year: form.year,
        kmsDriven: form.kmsDriven,
        price: form.price,
      });
      // Fills the description field directly (it's a real, stored field on
      // the listing) but the title is shown as a suggestion the dealer can
      // reference, NOT auto-filled anywhere — this app has no separate
      // "listing title" field (listings render as `{brand} {model}`
      // everywhere), so there's nowhere honest to put it automatically.
      setForm((f) => ({ ...f, description: data.description }));
      setSuggestedTitle(data.title);
    } catch (err) {
      setGenError(err.response?.data?.error || t('aiGenerateFailed'));
    } finally {
      setGenerating(false);
    }
  };

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files);
    const newImages = [...form.images];
    for (const file of files) {
      if (newImages.length >= maxPhotos) break;
      const reader = new FileReader();
      const promise = new Promise((resolve) => {
        reader.onload = () => resolve({ preview: reader.result, file });
      });
      reader.readAsDataURL(file);
      newImages.push(await promise);
    }
    setForm({ ...form, images: newImages });
  };

  const removeImage = (index) => {
    const images = form.images.filter((_, i) => i !== index);
    setForm({ ...form, images });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!location) {
      alert('Location required. Enable GPS.');
      return;
    }
    if (form.images.length === 0) {
      alert('At least one image required.');
      return;
    }
    setUploading(true);
    try {
      const sig = await getUploadSignature();
      const uploaded = await Promise.all(
        form.images.map(async (img) => {
          const result = await uploadImageToCloudinary(img.file, sig);
          return result;
        })
      );
      const fields = { ...form, images: uploaded, location };

      if (postType === 'free') {
        const { data } = await api.post('/listings', fields);
        router.push(`/listing/${data._id}`);
        return;
      }

      // Boosted (₹99) post — pay first, the listing is only actually
      // created once payment succeeds (see
      // /api/payments/razorpay/initiate.js's listing_post branch and
      // paymentEffects.js's grantPurchasedEffect). Nothing gets written
      // to /api/listings on this path at all.
      setUploading(false);
      setPayingForPost(true);
      const { data: order } = await api.post('/payments/razorpay/initiate', {
        type: 'listing_post',
        listingDraft: fields,
      });
      await openRazorpayCheckout({
        order,
        name: 'GariDekho',
        onSuccess: async (result) => {
          try {
            await api.post('/payments/razorpay/verify', { paymentId: order.paymentId, ...result });
            router.push(`/payment/status?paymentId=${order.paymentId}`);
          } catch (err) {
            alert(err.response?.data?.error || 'Could not confirm payment. Please check your dashboard in a moment.');
            setPayingForPost(false);
          }
        },
        onDismiss: () => setPayingForPost(false),
      });
    } catch (error) {
      alert(error.response?.data?.error || 'Submission failed');
      setUploading(false);
      setPayingForPost(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-6">{t('postListing')}</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1">{t('vehicleType')}</label>
          <select
            value={form.vehicleType}
            onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
            className="w-full border rounded-lg p-2"
          >
            {VEHICLE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block mb-1">{t('brand')}</label>
          <select
            value={form.brand}
            onChange={(e) => setForm({ ...form, brand: e.target.value })}
            className="w-full border rounded-lg p-2"
          >
            <option value="">--</option>
            {BRANDS.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block mb-1">{t('model')}</label>
          <input
            type="text"
            value={form.model}
            onChange={(e) => setForm({ ...form, model: e.target.value })}
            className="w-full border rounded-lg p-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block mb-1">{t('year')}</label>
            <input
              type="number"
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
              className="w-full border rounded-lg p-2"
              min="1990"
              max={new Date().getFullYear()}
            />
          </div>
          <div>
            <label className="block mb-1">{t('kmsDriven')}</label>
            <input
              type="number"
              value={form.kmsDriven}
              onChange={(e) => setForm({ ...form, kmsDriven: e.target.value })}
              className="w-full border rounded-lg p-2"
            />
          </div>
        </div>
        <div>
          <label className="block mb-1">{t('price')}</label>
          <input
            type="number"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            className="w-full border rounded-lg p-2"
            required
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block">{t('description')}</label>
            {isDealer && (
              <button
                type="button"
                onClick={handleGenerateDescription}
                disabled={generating}
                className="text-xs font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-50"
              >
                {hasAiTools ? '✨' : '🔒'} {generating ? t('generating') : t('generateWithAi')}
              </button>
            )}
          </div>
          {suggestedTitle && (
            <p className="text-xs text-ink-500 mb-1.5 bg-ink-50 rounded-lg px-2.5 py-1.5">
              💡 {t('suggestedTitle')}: <span className="font-medium text-ink-700">{suggestedTitle}</span>
            </p>
          )}
          {genError && <p className="text-xs text-red-600 mb-1.5">{genError}</p>}
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full border rounded-lg p-2"
            rows={3}
          />
        </div>
        <div>
          <label className="block mb-1">{t('photos')} ({form.images.length}/{maxPhotos})</label>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileChange}
            className="w-full"
            disabled={form.images.length >= maxPhotos}
          />
          <div className="flex flex-wrap gap-2 mt-2">
            {form.images.map((img, idx) => (
              <div key={idx} className="relative w-20 h-20">
                <img src={img.preview} className="w-full h-full object-cover rounded" alt="preview" />
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute top-0 right-0 bg-red-500 text-white rounded-full w-5 h-5 text-xs"
                >
                  x
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block mb-1">{t('whoCanSee')}</label>
          <select
            value={form.visibility}
            onChange={(e) => setForm({ ...form, visibility: e.target.value })}
            className="w-full border rounded-lg p-2"
          >
            <option value="both">{t('visibilityBoth')}</option>
            <option value="individual">{t('visibilityIndividualOnly')}</option>
            <option value="dealer">{t('visibilityDealerOnly')}</option>
          </select>
          <p className="text-xs text-ink-400 mt-1">{t('whoCanSeeHint')}</p>
        </div>

        {/* Free-vs-boosted choice — individuals only. A dealer's posting
            is governed by their subscription tier (see
            lib/subscriptionTiers.js), not this per-post choice; the
            monthly free-post allowance below is individual-seller-only
            (see lib/freePostAllowance.js). */}
        {postingStatus && !postingStatus.isDealer && (
          <div className="border rounded-xl p-3 space-y-2">
            <label className="block font-medium">{t('howToPost')}</label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="radio"
                name="postType"
                value="free"
                checked={postType === 'free'}
                onChange={() => setPostType('free')}
                disabled={postingStatus.freePostsRemaining === 0}
                className="mt-1"
              />
              <span>
                <span className="block font-medium text-sm">{t('postFree')}</span>
                <span className="block text-xs text-ink-400">
                  {postingStatus.freePostsRemaining > 0 ? t('freePostAvailableNote') : t('freePostUsedNote')}
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="radio"
                name="postType"
                value="boosted"
                checked={postType === 'boosted'}
                onChange={() => setPostType('boosted')}
                className="mt-1"
              />
              <span>
                <span className="block font-medium text-sm">₹{PRIORITY_POST.amount} — {t('postBoosted')}</span>
                <span className="block text-xs text-ink-400">{t('boostedPostNote', { days: PRIORITY_POST.days })}</span>
              </span>
            </label>
          </div>
        )}

        <Button type="submit" className="w-full" disabled={uploading || payingForPost}>
          {payingForPost
            ? t('opening')
            : uploading
              ? t('uploading')
              : postType === 'boosted' && postingStatus && !postingStatus.isDealer
                ? `${t('payAndPost')} — ₹${PRIORITY_POST.amount}`
                : t('submit')}
        </Button>
      </form>
    </div>
  );
}