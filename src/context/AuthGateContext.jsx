import { createContext, useContext, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';

const AuthGateContext = createContext();

// Central "you need to be logged in for this" mechanism. Replaces the
// old pattern (scattered across ListingCard.jsx, SaveSearchButton.jsx,
// DealerProfile.jsx, listing/new.jsx) of router.push('/auth/login') —
// which threw the person onto a full separate page and lost whatever
// they were doing. Call requireAuth(callback) from anywhere; if the
// user is already signed in, callback runs immediately. If not, a login
// popup opens, and callback runs automatically the moment login
// succeeds — so "click a listing while logged out" becomes "see a
// login popup, log in, and land exactly where you meant to go" rather
// than "get bounced to a login page and lose your place."
export function AuthGateProvider({ children }) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const requireAuth = useCallback((onAuthenticated) => {
    if (user) {
      onAuthenticated?.();
      return true; // already authenticated — caller can also branch on this return value directly, without a callback, for simple cases
    }
    // Stash the callback in state (wrapped in a function, since React's
    // setState would otherwise try to CALL a bare function passed to it
    // rather than store it).
    setPendingAction(() => onAuthenticated);
    setIsOpen(true);
    return false;
  }, [user]);

  const handleAuthenticated = useCallback(() => {
    setIsOpen(false);
    const action = pendingAction;
    setPendingAction(null);
    // Fires after the modal closes, on the next tick — avoids the
    // resumed action (e.g. a navigation) fighting with the modal's own
    // closing transition.
    if (action) setTimeout(action, 0);
  }, [pendingAction]);

  const closeGate = useCallback(() => {
    setIsOpen(false);
    setPendingAction(null);
  }, []);

  return (
    <AuthGateContext.Provider value={{ requireAuth, isOpen, closeGate, handleAuthenticated }}>
      {children}
    </AuthGateContext.Provider>
  );
}

export function useAuthGate() {
  const ctx = useContext(AuthGateContext);
  if (!ctx) throw new Error('useAuthGate must be used within AuthGateProvider');
  return ctx;
}
