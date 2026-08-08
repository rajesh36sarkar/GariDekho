import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import api from '@/lib/api';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Spinner from '@/components/ui/Spinner';
import Modal from '@/components/ui/Modal';
import ListingForm from '@/components/listing/ListingForm';
import { uploadImageToCloudinary, getUploadSignature } from '@/lib/cloudinary';
import Image from 'next/image';
import LocationSettings from '@/components/settings/LocationSettings';
import AccountSecuritySettings from '@/components/settings/AccountSecuritySettings';
import SavedItemsSection from '@/components/dashboard/SavedItemsSection';
import SavedSearchesSection from '@/components/dashboard/SavedSearchesSection';
import LeadsSection from '@/components/dashboard/LeadsSection';
import MessagesSection from '@/components/dashboard/MessagesSection';
import AnalyticsSection from '@/components/dashboard/AnalyticsSection';
import DemandSection from '@/components/dashboard/DemandSection';
import { TIERS, getEffectiveTier } from '@/lib/subscriptionTiers';

const LISTING_LIMITS = { individual: 2, dealer: 50 };
const CROP_SIZE = 280;

const loadImageFromFile = (file) => new Promise((resolve, reject) => {
  const img = new window.Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = URL.createObjectURL(file);
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

async function cropAndCompressProfileImage(file, { zoom, offsetX, offsetY }) {
  const image = await loadImageFromFile(file);
  const minScale = Math.max(CROP_SIZE / image.width, CROP_SIZE / image.height);
  const scale = minScale * zoom;

  const displayW = image.width * scale;
  const displayH = image.height * scale;
  const left = (CROP_SIZE - displayW) / 2 + offsetX;
  const top = (CROP_SIZE - displayH) / 2 + offsetY;

  let sx = (0 - left) / scale;
  let sy = (0 - top) / scale;
  let sw = CROP_SIZE / scale;
  let sh = CROP_SIZE / scale;

  sx = clamp(sx, 0, image.width - sw);
  sy = clamp(sy, 0, image.height - sh);

  const outputSize = 800;
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outputSize, outputSize);

  let quality = 0.86;
  let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  while (blob && blob.size > 350 * 1024 && quality > 0.5) {
    quality -= 0.08;
    // Re-encode with lower quality until comfortably compressed.
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  }

  if (!blob) {
    throw new Error('Failed to process image');
  }

  return new File([blob], `profile-${Date.now()}.jpg`, { type: 'image/jpeg' });
}

export default function Dashboard() {
  const { user, updateUser, loading: authLoading } = useAuth();
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    age: user?.age || '',
    gender: user?.gender || '',
  });
  const [profilePic, setProfilePic] = useState(user?.profilePicture || '');
  const [profilePicPublicId, setProfilePicPublicId] = useState(user?.profilePicturePublicId || '');
  const [uploading, setUploading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [selectedPhotoPreview, setSelectedPhotoPreview] = useState('');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [showCropModal, setShowCropModal] = useState(false);
  const [showForm, setShowForm] = useState(false);

  // ---- My Listings ----
  const [listings, setListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(true);

  const fetchMyListings = useCallback(async () => {
    if (!user?._id) return;
    setListingsLoading(true);
    try {
      const { data } = await api.get(`/listings/search?userId=${user._id}`);
      setListings(data.vehicles || []);
    } catch (err) {
      console.error(err);
    } finally {
      setListingsLoading(false);
    }
  }, [user?._id]);

  useEffect(() => {
    fetchMyListings();
  }, [fetchMyListings]);

  useEffect(() => {
    setProfilePic(user?.profilePicture || '');
    setProfilePicPublicId(user?.profilePicturePublicId || '');
  }, [user?.profilePicture, user?.profilePicturePublicId]);

  const handleDeleteListing = async (id) => {
    if (!confirm(t('deleteConfirm'))) return;
    try {
      await api.delete(`/listings/${id}`);
      setListings((prev) => prev.filter((v) => v._id !== id));
      updateUser({ activeListings: Math.max(0, (user.activeListings || 1) - 1) });
    } catch (err) {
      alert('Could not delete listing.');
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/user/update-profile', {
        ...formData,
        profilePicture: profilePic,
        profilePicturePublicId: profilePicPublicId,
      });
      updateUser(data.user);
      setEditing(false);
    } catch (err) {
      alert('Update failed');
    }
  };

  const handleProfilePicChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setSelectedPhoto(file);
    setSelectedPhotoPreview(URL.createObjectURL(file));
    setCropZoom(1);
    setCropX(0);
    setCropY(0);
    setShowCropModal(true);
    e.target.value = '';
  };

  const closeCropModal = () => {
    setShowCropModal(false);
    if (selectedPhotoPreview) URL.revokeObjectURL(selectedPhotoPreview);
    setSelectedPhoto(null);
    setSelectedPhotoPreview('');
  };

  const handleUploadCroppedPhoto = async () => {
    if (!selectedPhoto) return;
    setUploading(true);
    try {
      if (profilePicPublicId || user?.profilePicture) {
        // Requirement: remove old profile photo before saving the new one.
        await api.delete('/user/profile-picture');
      }

      const croppedCompressedFile = await cropAndCompressProfileImage(selectedPhoto, {
        zoom: cropZoom,
        offsetX: cropX,
        offsetY: cropY,
      });
      const sig = await getUploadSignature();
      const result = await uploadImageToCloudinary(croppedCompressedFile, sig);

      const { data } = await api.put('/user/update-profile', {
        profilePicture: result.url,
        profilePicturePublicId: result.publicId,
      });

      setProfilePic(result.url);
      setProfilePicPublicId(result.publicId);
      updateUser(data.user);
      closeCropModal();
    } catch (err) {
      alert('Photo upload failed');
    } finally {
      setUploading(false);
    }
  };

  if (authLoading) return <Spinner />;
  if (!user) return <p className="p-8 text-center">Please login first.</p>;

  const isDealer = user.role === 'dealer';
  // NOT a raw status === 'active' check — that field can lag behind
  // reality until the admin-panel lazy-expiry sweep runs (see
  // /api/admin/users/index.js), which a dealer's own dashboard load never
  // triggers. getEffectiveTier() independently re-checks expiresAt every
  // time, so this can never show an expired subscription as active
  // regardless of whether that background sweep has run yet — same
  // reasoning every gated feature route already relies on.
  const subActive = getEffectiveTier(user).label !== null;
  const limit = LISTING_LIMITS[user.role] ?? LISTING_LIMITS.individual;
  const usedListings = user.activeListings ?? listings.length;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-8">
      {/* Profile Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex flex-col md:flex-row gap-6 items-center">
          <div className="relative w-24 h-24 rounded-full overflow-hidden bg-ink-200 shrink-0">
            {profilePic ? (
              <Image src={profilePic} fill sizes="96px" className="object-cover" alt="profile" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-ink-400">📷</div>
            )}
          </div>
          <div className="flex-1 w-full">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold">{user.name || 'User'}</h1>
              {isDealer && subActive && <Badge type="dealer">{t('dealerBadge')}</Badge>}
              {!isDealer && <Badge type="individual">{t('individualBadge')}</Badge>}
              {user.isIdentityVerified && <Badge type="verified">✓ {t('verifiedBadge')}</Badge>}
            </div>
            <p className="text-ink-600">{user.phoneNumber} {user.email ? `| ${user.email}` : ''}</p>
            {!editing ? (
              <div className="mt-2">
                <p className="text-sm text-ink-500">Age: {user.age || '—'} | Gender: {user.gender || '—'}</p>
                <Button onClick={() => setEditing(true)} variant="secondary" className="mt-2 !py-2 !px-4">
                  {t('edit')} {t('profile')}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleProfileUpdate} className="space-y-3 mt-4">
                <input
                  type="text"
                  placeholder="Name"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full border p-2 rounded"
                />
                <input
                  type="number"
                  placeholder="Age"
                  value={formData.age}
                  onChange={e => setFormData({ ...formData, age: e.target.value })}
                  className="w-full border p-2 rounded"
                />
                <select
                  value={formData.gender}
                  onChange={e => setFormData({ ...formData, gender: e.target.value })}
                  className="w-full border p-2 rounded"
                >
                  <option value="">Select Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
                <label className="block text-sm">
                  Profile Picture
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePicChange}
                    className="mt-1 block"
                  />
                  {uploading && <span className="text-xs text-ink-500">Uploading…</span>}
                </label>
                <div className="flex gap-2">
                  <Button type="submit" variant="primary" className="!py-2 !px-4">{t('save')}</Button>
                  <Button type="button" variant="secondary" className="!py-2 !px-4" onClick={() => setEditing(false)}>{t('cancel')}</Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={showCropModal} onClose={closeCropModal}>
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-ink-900">Crop Profile Photo</h3>
          <p className="text-xs text-ink-500">Choose crop area, then we compress the image before upload.</p>
          <div className="mx-auto rounded-xl overflow-hidden border border-ink-200 bg-ink-100" style={{ width: CROP_SIZE, height: CROP_SIZE }}>
            {selectedPhotoPreview && (
              <div className="w-full h-full relative overflow-hidden">
                <img
                  src={selectedPhotoPreview}
                  alt="Crop preview"
                  className="absolute max-w-none"
                  style={{
                    left: '50%',
                    top: '50%',
                    transform: `translate(calc(-50% + ${cropX}px), calc(-50% + ${cropY}px)) scale(${cropZoom})`,
                    transformOrigin: 'center center',
                  }}
                />
              </div>
            )}
          </div>
          <div className="space-y-2">
            <label className="text-xs text-ink-600 block">Zoom</label>
            <input
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={cropZoom}
              onChange={(e) => setCropZoom(Number(e.target.value))}
              className="w-full"
            />
            <label className="text-xs text-ink-600 block">Move Left / Right</label>
            <input
              type="range"
              min="-160"
              max="160"
              step="1"
              value={cropX}
              onChange={(e) => setCropX(Number(e.target.value))}
              className="w-full"
            />
            <label className="text-xs text-ink-600 block">Move Up / Down</label>
            <input
              type="range"
              min="-160"
              max="160"
              step="1"
              value={cropY}
              onChange={(e) => setCropY(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="secondary" onClick={closeCropModal} className="!py-2 !px-4">{t('cancel')}</Button>
            <Button type="button" variant="primary" onClick={handleUploadCroppedPhoto} disabled={uploading} className="!py-2 !px-4">
              {uploading ? 'Saving…' : 'Crop & Save'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Location settings — resident location for everyone, shop location for
          dealers. id="location" is a deep-link target from DemandSection's
          "set your location" prompt (dealer/demand returns hasLocation:false
          until this is filled in). */}
      <div id="location" className="bg-white rounded-lg shadow p-6">
        <h2 className="font-bold text-lg mb-1">{t('locationSettingsTitle')}</h2>
        <p className="text-ink-500 text-sm mb-4">{t('locationSettingsSubtitle')}</p>
        <LocationSettings />
      </div>

      {/* Account security — set a password so this (Google-created)
          account can also be signed into with email+password. Only real
          "signup" is Google now — see the trust/verification overhaul. */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="font-bold text-lg mb-1">{t('accountSecurityTitle')}</h2>
        <AccountSecuritySettings />
      </div>

      {/* Dealer subscription card — only shown to dealers */}
      {isDealer && (
        <div className={`rounded-lg shadow p-6 ${subActive ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'}`}>
          <h2 className="font-bold text-lg mb-1">{t('subscription')}</h2>
          {subActive ? (
            <p className="text-green-800 text-sm">
              {t('activePlan')}: {TIERS[user.subscription.tier]?.label || user.subscription.tier} · valid till {user.subscription?.expiresAt ? new Date(user.subscription.expiresAt).toLocaleDateString() : '—'}
            </p>
          ) : (
            <>
              <p className="text-yellow-800 text-sm mb-3">Your dealer subscription is inactive — you&apos;re limited to {LISTING_LIMITS.individual} listings until it&apos;s active.</p>
              <Link href="/subscription">
                <Button variant="primary" className="!py-2 !px-4">{t('subscribeNow')}</Button>
              </Link>
            </>
          )}
        </div>
      )}

      {/* Analytics — dealer-only. Overview of how listings are
          performing (views, saves, leads); see /api/dealer/analytics
          for exactly what's real vs. not-yet-tracked. */}
      {isDealer && (
        <div className="bg-white rounded-lg shadow p-6">
          <AnalyticsSection />
        </div>
      )}

      {/* Demand — dealer-only. "What should I stock", from nearby
          unmatched saved searches + AI chat search intent; see
          /api/dealer/demand. */}
      {isDealer && (
        <div className="bg-white rounded-lg shadow p-6">
          <DemandSection />
        </div>
      )}

      {/* Leads (CRM) — dealer-only. Every buyer who tapped Call/WhatsApp
          on one of this dealer's listings shows up here; see
          /api/leads and ListingDetail.jsx's trackLead(). */}
      {isDealer && (
        <div className="bg-white rounded-lg shadow p-6">
          <LeadsSection />
        </div>
      )}

      {/* Messages — inbox for both roles (Phase 3.5): dealers see every
          buyer conversation across their listings; buyers see every
          dealer they've messaged. Same MessagesSection component and
          same /api/messages/conversations endpoint for both — that
          route already branches its query on req.user.role, so no
          buyer-specific variant was needed. */}
      <div className="bg-white rounded-lg shadow p-6">
        <MessagesSection />
      </div>

      {/* Listing limit + post button */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-bold">{t('postListing')}</h2>
            <p className="text-sm text-ink-500">{usedListings} / {limit} active listings used</p>
          </div>
          <Button
            onClick={() => setShowForm((s) => !s)}
            variant={showForm ? 'secondary' : 'primary'}
            className="!py-2 !px-5"
            disabled={usedListings >= limit}
          >
            {showForm ? t('cancel') : `+ ${t('sell')}`}
          </Button>
        </div>
        {usedListings >= limit && (
          <p className="text-sm text-red-600 mt-2">
            {isDealer ? 'Dealer limit reached.' : t('freeLimitReached')}
          </p>
        )}
        {showForm && (
          <div className="mt-6">
            {/* ListingForm redirects to /listing/[id] on success; My Listings below
                refreshes automatically next time this page mounts. */}
            <ListingForm />
          </div>
        )}
      </div>

      {/* My Listings */}
      <div>
        <h2 className="text-xl font-bold mb-4">{t('myListings')}</h2>
        {listingsLoading ? (
          <Spinner />
        ) : listings.length === 0 ? (
          <p className="text-ink-500">{t('noListings')}</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {listings.map((v) => (
              <div key={v._id} className="bg-white border rounded-lg overflow-hidden shadow-sm">
                <img src={v.images?.[0]?.url} className="w-full h-32 object-cover" alt="" />
                <div className="p-3">
                  <p className="font-medium text-sm">{v.brand} {v.model} ({v.year})</p>
                  <p className="text-sm text-ink-600">₹{v.price?.toLocaleString()}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge type={v.status === 'active' ? 'default' : 'individual'}>{v.status}</Badge>
                    {v.isFeatured && <Badge type="featured">Featured</Badge>}
                  </div>
                  <button
                    onClick={() => handleDeleteListing(v._id)}
                    className="mt-2 text-sm text-red-600 hover:underline"
                  >
                    {t('delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Saved Vehicles / Saved Dealers */}
      <SavedItemsSection />

      {/* Saved Searches */}
      <SavedSearchesSection />
    </div>
  );
}
