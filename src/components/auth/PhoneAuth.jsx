import { useState } from 'react';
import { getAuth, signInWithPhoneNumber, RecaptchaVerifier } from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import Button from '@/components/ui/Button';
import app from '@/lib/firebase';

const auth = getAuth(app);

export default function PhoneAuth() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const router = useRouter();

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('phone');
  const [confirmResult, setConfirmResult] = useState(null);
  const [error, setError] = useState('');

  const setupRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(
        auth,
        'recaptcha-container',
        { size: 'invisible', callback: () => {} }
      );
    }
  };

  const sendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setupRecaptcha();
    const phoneNumber = '+91' + phone.trim();
    try {
      const confirmation = await signInWithPhoneNumber(auth, phoneNumber, window.recaptchaVerifier);
      setConfirmResult(confirmation);
      setStep('otp');
    } catch (err) {
      setError(t('errorSendingOtp'));
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const result = await confirmResult.confirm(otp);
      const idToken = await result.user.getIdToken();
      let location = null;
      if (navigator.geolocation) {
        try {
          const pos = await new Promise((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject)
          );
          location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        } catch (geoErr) {}
      }
      await login(idToken, result.user.phoneNumber, location);
      router.push('/');
    } catch (err) {
      setError(t('invalidOtp'));
    }
  };

  return (
    <div className="max-w-md mx-auto p-4 mt-10">
      <h1 className="text-2xl font-bold mb-6">{t('loginTitle')}</h1>
      <div id="recaptcha-container"></div>
      {error && <p className="text-red-500 mb-3">{error}</p>}
      {step === 'phone' ? (
        <form onSubmit={sendOtp}>
          <label className="block mb-2 font-medium">{t('phoneNumber')}</label>
          <div className="flex items-center border rounded-lg overflow-hidden">
            <span className="bg-ink-100 px-3 py-2">+91</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="flex-1 p-2 outline-none"
              placeholder="9876543210"
              required
            />
          </div>
          <Button type="submit" className="w-full mt-4">{t('sendOtp')}</Button>
        </form>
      ) : (
        <form onSubmit={verifyOtp}>
          <label className="block mb-2 font-medium">{t('enterOtp')}</label>
          <input
            type="text"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            className="w-full p-3 border rounded-lg"
            maxLength={6}
            required
          />
          <Button type="submit" variant="success" className="w-full mt-4">{t('verifyOtp')}</Button>
          <button
            type="button"
            onClick={() => setStep('phone')}
            className="mt-2 w-full text-brand-600 text-sm"
          >
            {t('changeNumber')}
          </button>
        </form>
      )}
    </div>
  );
}