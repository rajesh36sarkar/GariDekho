import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import Button from '@/components/ui/Button';

export default function CityRequestForm({ coords }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({ requestedCity: '', contactName: '', contactPhone: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post('/city-requests', {
        ...form,
        lat: coords?.lat,
        lng: coords?.lng,
      });
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.error || t('genericError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return <p className="text-emerald-700 text-sm font-medium py-2">{t('requestCitySuccess')}</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && (
        <p className="text-red-600 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
      )}
      <input
        type="text"
        required
        placeholder={t('yourCityPlaceholder')}
        value={form.requestedCity}
        onChange={update('requestedCity')}
        className="w-full border p-2.5 rounded-lg text-sm"
      />
      <input
        type="text"
        required
        placeholder={t('yourNamePlaceholder')}
        value={form.contactName}
        onChange={update('contactName')}
        className="w-full border p-2.5 rounded-lg text-sm"
      />
      <input
        type="tel"
        required
        placeholder={t('yourPhonePlaceholder')}
        value={form.contactPhone}
        onChange={update('contactPhone')}
        className="w-full border p-2.5 rounded-lg text-sm"
      />
      <textarea
        placeholder={t('yourMessagePlaceholder')}
        value={form.message}
        onChange={update('message')}
        rows={2}
        className="w-full border p-2.5 rounded-lg text-sm resize-none"
      />
      <Button type="submit" variant="primary" disabled={submitting} className="w-full !py-2.5">
        {submitting ? t('loading') : t('requestCitySubmit')}
      </Button>
    </form>
  );
}
