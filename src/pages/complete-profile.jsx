import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { useTranslation } from 'react-i18next';
import ImageReel from '@/components/layout/ImageReel';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import { DISTRICTS } from '@/lib/constants';

export default function CompleteProfile() {
  const { user, updateUser, needsProfileCompletion, loading } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [district, setDistrict] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 1. Redirect if profile already complete
  useEffect(() => {
    if (!loading && !needsProfileCompletion) {
      router.push('/');
    }
  }, [loading, needsProfileCompletion, router]);

  // Fill user data when available
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phoneNumber ? user.phoneNumber.replace(/^\+91/, '') : '');
      setAge(user.age || '');
      setGender(user.gender || '');
      setDistrict(user.district || '');
    }
  }, [user]);

  // 2. While checking auth, show spinner
  if (loading || !needsProfileCompletion) {
    return <Spinner />;
  }

  // Firebase phone OTP is removed from this flow. Save profile directly.
  const submitProfile = async () => {
    setSubmitting(true);
    try {
      const { data } = await api.put('/user/update-profile', {
        name,
        phoneNumber: phone ? `+91${phone.trim()}` : undefined,
        age: Number(age),
        gender,
        district,
      });
      updateUser(data.user);
      router.push('/dashboard');
    } catch (err) {
      console.error('[submitProfile] Profile update error:', err.response?.data || err);
      alert(err.response?.data?.error || t('genericError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-50 via-ink-50 to-accent-50 p-4">
      <div className="flex flex-col md:flex-row max-w-4xl w-full bg-white rounded-2xl shadow-popover overflow-hidden">
        {/* Left side: Form */}
        <div className="md:w-1/2 p-8 md:p-12">
          <h2 className="text-2xl font-extrabold text-ink-900 mb-6">{t('completeProfileTitle')}</h2>
          <div className="space-y-4">
            <div>
              <label className="app-label">{t('name')}</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="app-input"
                required
              />
            </div>
            <div>
              <label className="app-label">{t('email')}</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="app-input bg-ink-100 text-ink-400"
              />
            </div>
            <div>
              <label className="app-label">{t('phoneNumber')}</label>
              <div className="flex items-center border border-ink-200 rounded-xl overflow-hidden focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 transition">
                <span className="bg-ink-100 px-3 py-2.5 text-sm text-ink-600">+91</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="flex-1 p-2.5 outline-none text-sm"
                  placeholder="9876543210"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="app-label">{t('age')}</label>
                <input
                  type="number"
                  value={age}
                  onChange={e => setAge(e.target.value)}
                  className="app-input"
                />
              </div>
              <div className="flex-1">
                <label className="app-label">{t('gender')}</label>
                <select
                  value={gender}
                  onChange={e => setGender(e.target.value)}
                  className="app-input"
                >
                  <option value="">--</option>
                  <option value="male">{t('male')}</option>
                  <option value="female">{t('female')}</option>
                  <option value="other">{t('other')}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="app-label">{t('district')}</label>
              <select value={district} onChange={e => setDistrict(e.target.value)} className="app-input" required>
                <option value="">--</option>
                {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <Button onClick={submitProfile} disabled={submitting} className="w-full">
              {submitting ? t('sending') : t('save')}
            </Button>
          </div>
        </div>
        {/* Right side: Image Reel (9:16 aspect) */}
        <div className="md:w-1/2 bg-ink-50 flex items-center justify-center p-4">
          <div className="w-full aspect-[9/16] max-h-96 rounded-xl overflow-hidden">
            <ImageReel />
          </div>
        </div>
      </div>
    </div>
  );
}
