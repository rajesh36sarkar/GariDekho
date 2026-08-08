import { useTranslation } from 'react-i18next';
import Button from '@/components/ui/Button';
import CityRequestForm from './CityRequestForm';

export default function NotAvailableScreen({ reason, onRetry, coords }) {
  const { t } = useTranslation();

  return (
    <div className="max-w-md mx-auto px-4 py-12 text-center">
      <div className="text-5xl mb-4">{reason === 'needsLocation' ? '📍' : '🛵'}</div>

      {reason === 'needsLocation' ? (
        <>
          <h1 className="text-xl font-extrabold text-ink-900 mb-2">{t('locationNeededTitle')}</h1>
          <p className="text-ink-500 text-sm mb-6">{t('locationNeededBody')}</p>
          <Button onClick={onRetry} variant="primary">{t('tryAgain')}</Button>
        </>
      ) : (
        <>
          <h1 className="text-xl font-extrabold text-ink-900 mb-2">{t('notAvailableTitle')}</h1>
          <p className="text-ink-500 text-sm mb-8">{t('notAvailableBody')}</p>
          <div className="app-card p-6 text-left">
            <h2 className="font-bold text-ink-900 mb-1">{t('requestCityTitle')}</h2>
            <p className="text-ink-500 text-xs mb-4">{t('requestCitySubtitle')}</p>
            <CityRequestForm coords={coords} />
          </div>
        </>
      )}
    </div>
  );
}
