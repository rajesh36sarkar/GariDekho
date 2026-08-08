import { useTranslation } from 'react-i18next';
import { VEHICLE_TYPES, BRANDS } from '@/lib/constants';

export default function SearchFilters({ filters, setFilters, onSearch }) {
  const { t } = useTranslation();

  const handleChange = (key, value) => {
    setFilters({ ...filters, [key]: value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch();
  };

  const selectClass =
    'w-full border border-ink-200 rounded-lg px-2.5 py-2 text-sm bg-white outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100';

  return (
    <form onSubmit={handleSubmit} className="app-card p-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div>
          <label className="app-label !mb-1">{t('vehicleType')}</label>
          <select
            value={filters.type || ''}
            onChange={(e) => handleChange('type', e.target.value)}
            className={selectClass}
          >
            <option value="">{t('all')}</option>
            {VEHICLE_TYPES.map((type) => (
              <option key={type} value={type}>{t(type)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="app-label !mb-1">{t('brand')}</label>
          <select
            value={filters.brand || ''}
            onChange={(e) => handleChange('brand', e.target.value)}
            className={selectClass}
          >
            <option value="">{t('all')}</option>
            {BRANDS.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="app-label !mb-1">{t('minPrice')}</label>
          <input
            type="number"
            value={filters.minPrice || ''}
            onChange={(e) => handleChange('minPrice', e.target.value)}
            className={selectClass}
            placeholder="0"
          />
        </div>
        <div>
          <label className="app-label !mb-1">{t('maxPrice')}</label>
          <input
            type="number"
            value={filters.maxPrice || ''}
            onChange={(e) => handleChange('maxPrice', e.target.value)}
            className={selectClass}
            placeholder="any"
          />
        </div>
        <div>
          <label className="app-label !mb-1">{t('year')}</label>
          <input
            type="number"
            value={filters.year || ''}
            onChange={(e) => handleChange('year', e.target.value)}
            className={selectClass}
            placeholder="e.g., 2020"
          />
        </div>
        <div>
          <label className="app-label !mb-1">{t('radius')}</label>
          <select
            value={filters.radius || 15}
            onChange={(e) => handleChange('radius', e.target.value)}
            className={selectClass}
          >
            <option value="5">5 km</option>
            <option value="15">15 km</option>
            <option value="30">30 km</option>
            <option value="50">50 km</option>
            <option value="100">100 km</option>
          </select>
        </div>
      </div>
      <button
        type="submit"
        className="mt-3 w-full bg-brand-600 hover:bg-brand-700 text-white py-2.5 rounded-xl font-semibold transition shadow-card active:scale-[0.99]"
      >
        {t('search')}
      </button>
    </form>
  );
}