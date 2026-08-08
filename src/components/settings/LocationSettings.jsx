import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Button from '@/components/ui/Button';
import { DISTRICTS } from '@/lib/constants';
import { clearServiceAreaCache } from '@/components/gating/ServiceAreaGate';

function hasCoords(point) {
  return Array.isArray(point?.coordinates) && point.coordinates.some((c) => c !== 0);
}

function LocationBlock({ title, subtitle, district, hasLocation, onSave, districtOptions }) {
  const { t } = useTranslation();
  const [selectedDistrict, setSelectedDistrict] = useState(district || '');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setStatus(t('locationNeededBody'));
      return;
    }
    setBusy(true);
    setStatus('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await onSave({ lat: pos.coords.latitude, lng: pos.coords.longitude, district: selectedDistrict || undefined });
          setStatus(t('locationSaved'));
        } catch (err) {
          setStatus(err.response?.data?.error || t('genericError'));
        } finally {
          setBusy(false);
        }
      },
      () => {
        setStatus(t('locationNeededBody'));
        setBusy(false);
      }
    );
  };

  const saveDistrictOnly = async () => {
    setBusy(true);
    setStatus('');
    try {
      await onSave({ district: selectedDistrict || undefined });
      setStatus(t('locationSaved'));
    } catch (err) {
      setStatus(err.response?.data?.error || t('genericError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border rounded-lg p-4">
      <h3 className="font-bold text-ink-900 text-sm">{title}</h3>
      <p className="text-ink-500 text-xs mb-3">{subtitle}</p>
      <p className="text-xs mb-3">
        {hasLocation
          ? <span className="text-emerald-700 font-medium">{t('locationSet')}</span>
          : <span className="text-amber-700 font-medium">{t('locationNotSet')}</span>}
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={selectedDistrict}
          onChange={(e) => setSelectedDistrict(e.target.value)}
          className="border p-2 rounded-lg text-sm flex-1"
        >
          <option value="">{t('selectDistrict')}</option>
          {districtOptions.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <Button type="button" variant="secondary" disabled={busy} onClick={saveDistrictOnly} className="!py-2 !px-4 text-sm shrink-0">
          {t('save')}
        </Button>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={useCurrentLocation}
        className="mt-2 text-brand-700 text-xs font-semibold hover:underline disabled:opacity-50"
      >
        📍 {t('useCurrentLocation')}
      </button>
      {status && <p className="text-xs text-ink-500 mt-2">{status}</p>}
    </div>
  );
}

export default function LocationSettings() {
  const { user, updateUser } = useAuth();
  const { t } = useTranslation();
  const isDealer = user?.role === 'dealer';

  const saveResident = async ({ lat, lng, district }) => {
    const { data } = await api.put('/user/update-profile', { lat, lng, district });
    updateUser(data.user);
    clearServiceAreaCache(); // force a fresh gate check next load — see ServiceAreaGate.jsx
  };

  const saveShop = async ({ lat, lng, district }) => {
    const { data } = await api.put('/user/update-shop', { lat, lng, district });
    updateUser({ shop: data.shop });
  };

  return (
    <div className="space-y-4">
      <LocationBlock
        title={t('myLocationTitle')}
        subtitle={t('myLocationSubtitle')}
        district={user?.district}
        hasLocation={hasCoords(user?.location)}
        onSave={saveResident}
        districtOptions={DISTRICTS}
      />
      {isDealer && (
        <LocationBlock
          title={t('shopLocationTitle')}
          subtitle={t('shopLocationSubtitle')}
          district={user?.shop?.district}
          hasLocation={hasCoords(user?.shop?.location)}
          onSave={saveShop}
          districtOptions={DISTRICTS}
        />
      )}
    </div>
  );
}
