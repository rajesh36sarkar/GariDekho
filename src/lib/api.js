import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

// Request interceptor: attach the stored JWT (if any) to every request.
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('garidekho_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor: only treat a 401 as "your session expired" when
// the failed request actually carried our app token in the first place.
// Auth endpoints (verify-token, register, set-role) can legitimately
// return 401 for reasons that have nothing to do with an existing
// session — e.g. a stale/invalid Firebase ID token on a brand-new login
// attempt — and forcing a redirect there would interrupt the login flow
// itself and wipe whatever error message the caller (AuthContext) is
// about to show. A hard `window.location` reload is also avoided: it
// nukes all in-memory React state, so even a *legitimate* expired-session
// 401 would blow away any UI feedback mid-transition. Callers can still
// listen for the 'garidekho:session-expired' event to react in-place
// (e.g. show a toast) without a full reload.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const hadAuthHeader = !!error.config?.headers?.Authorization;

    if (status === 401 && hadAuthHeader && typeof window !== 'undefined') {
      localStorage.removeItem('garidekho_token');
      window.dispatchEvent(new CustomEvent('garidekho:session-expired'));
      if (window.location.pathname !== '/auth/login') {
        window.location.assign('/auth/login');
      }
    }
    return Promise.reject(error);
  }
);

export default api;