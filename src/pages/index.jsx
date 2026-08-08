import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import ListingCard from '@/components/listing/ListingCard';
import SearchFilters from '@/components/search/SearchFilters';
import SaveSearchButton from '@/components/search/SaveSearchButton';
import useLocation from '@/hooks/useLocation';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import LoginPopup from '@/components/auth/LoginPopup';
import { useAuth } from '@/context/AuthContext';

export default function Home() {
  const { t } = useTranslation();
  const { location } = useLocation();
  const { isAuthenticated } = useAuth();
  const [filters, setFilters] = useState({ type: '', brand: '', minPrice: '', maxPrice: '', year: '', radius: 15 });
  const [vehicles, setVehicles] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [heroOpen, setHeroOpen] = useState(false);
  const [hasAutoOpened, setHasAutoOpened] = useState(false);
  const ignoreAutoCloseRef = useRef(false);

  // 30‑second timer for login popup
  useEffect(() => {
    if (!isAuthenticated) {
      const timer = setTimeout(() => setShowPopup(true), 30000);
      return () => clearTimeout(timer);
    } else {
      setShowPopup(false);
    }
  }, [isAuthenticated]);

  const fetchListings = async (pageNum = 1) => {
    setLoading(true);
    try {
      const params = { ...filters, page: pageNum };
      if (location) {
        params.lat = location.lat;
        params.lng = location.lng;
      }
      const { data } = await api.get('/listings/search', { params });
      if (pageNum === 1) setVehicles(data.vehicles);
      else setVehicles(prev => [...prev, ...data.vehicles]);
      setPage(data.page);
      setPages(data.pages);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => {

    fetchListings(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (location) fetchListings(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  useEffect(() => {
    const onScroll = () => {
      if (!hasAutoOpened && window.scrollY > 24) {
        ignoreAutoCloseRef.current = true;
        setHeroOpen(true);
        setHasAutoOpened(true);
        window.setTimeout(() => {
          ignoreAutoCloseRef.current = false;
        }, 220);
        return;
      }

      if (heroOpen && !ignoreAutoCloseRef.current && window.scrollY > 120) {
        setHeroOpen(false);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [hasAutoOpened, heroOpen]);

  const handleSearch = () => {
    setVehicles([]);
    setPage(1);
    setHeroOpen(false);
    fetchListings(1);
    window.scrollTo({ top: 240, behavior: 'smooth' });
  };

  const loadMore = () => { if (page < pages) fetchListings(page + 1); };

  return (
    <div className="relative">
      <div className="fixed inset-x-0 top-16 z-30 pointer-events-none px-3 md:px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-center">
            <div className="w-full max-w-5xl pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  ignoreAutoCloseRef.current = true;
                  setHeroOpen((open) => !open);
                  window.setTimeout(() => {
                    ignoreAutoCloseRef.current = false;
                  }, 220);
                }}
                className="mx-auto flex items-center gap-2 rounded-full bg-white/92 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-900 shadow-card backdrop-blur-md transition hover:bg-brand-800 hover:text-white"
                aria-expanded={heroOpen}
                aria-controls="home-hero-tray"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className={`transition-transform duration-300 ${heroOpen ? 'rotate-180' : ''}`}
                >
                  <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {heroOpen ? 'Hide Search Panel' : 'Open Search Panel'}
              </button>

              <div
                id="home-hero-tray"
                className={`overflow-hidden transition-all duration-500 ${heroOpen ? 'max-h-[520px] opacity-100 mt-2' : 'max-h-0 opacity-0 mt-0'}`}
              >
                <div className="rounded-[28px] border border-brand-100 bg-white px-4 py-5 shadow-popover md:px-6 md:py-6">
                  <h1 className="text-brand-900 text-xl md:text-2xl font-extrabold tracking-tight mb-5">{t('tagline')}</h1>
                  <SearchFilters filters={filters} setFilters={setFilters} onSearch={handleSearch} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-16 md:pt-20">
        <div className="h-10 md:h-12" />
      </div>

      <div className="max-w-6xl mx-auto p-4">
        {loading && page === 1 ? (
          <Spinner />
        ) : vehicles.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-4xl mb-3">🔍</div>
            <SaveSearchButton filters={filters} location={location} />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 mt-2">
              {vehicles.map((v, i) => <ListingCard key={v._id} vehicle={v} imagePriority={i === 0} />)}
            </div>
            {page < pages && (
              <div className="text-center mt-8">
                <Button onClick={loadMore} variant="secondary" disabled={loading}>
                  {loading ? t('loading') : t('loadMore')}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
      <LoginPopup isOpen={showPopup} />
    </div>
  );
}
