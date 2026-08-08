import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../../public/locales/en.json';
import hi from '../../public/locales/hi.json';
import bn from '../../public/locales/bn.json';

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'bn'];
export const STORAGE_KEY = 'garidekho_lang';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      hi: { translation: hi },
      bn: { translation: bn },
    },
    // Always start in English, on both server and client — this keeps
    // server-rendered HTML and the first client render identical, which
    // Next.js requires to avoid hydration errors. A saved language
    // preference (see restoreLanguage below) is applied right after
    // mount instead, from a useEffect in Header.jsx.
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    // No auto-detection plugin – language is chosen manually and
    // remembered via localStorage.
  });

// Wrap changeLanguage so every call also persists the choice.
const originalChangeLanguage = i18n.changeLanguage.bind(i18n);
i18n.changeLanguage = (lng, ...rest) => {
  if (typeof window !== 'undefined' && SUPPORTED_LANGUAGES.includes(lng)) {
    window.localStorage.setItem(STORAGE_KEY, lng);
  }
  return originalChangeLanguage(lng, ...rest);
};

// Call once, client-side only, after mount (e.g. in a useEffect) to
// switch to whatever language the person picked on a previous visit.
export function restoreLanguage() {
  if (typeof window === 'undefined') return;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (SUPPORTED_LANGUAGES.includes(saved) && saved !== i18n.language) {
    originalChangeLanguage(saved);
  }
}

export default i18n;
