import { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  linkWithCredential,
  EmailAuthProvider,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';
import { getAuthToken, setAuthToken, removeAuthToken } from '@/lib/auth';
import api from '@/lib/api';
import RoleSelector from '@/components/auth/RoleSelector';
import PreferencesPopup from '@/components/onboarding/PreferencesPopup';
import { getAuthErrorMessage, isSilentAuthError } from '@/lib/authErrors';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showRoleSelector, setShowRoleSelector] = useState(false);
  const [pendingToken, setPendingToken] = useState(null);
  const router = useRouter();

  // Restore session on mount. A missing token means "not logged in" —
  // nothing to do. A present token that fails to resolve is more
  // nuanced: only clear it when the server actually rejected it
  // (401/403 — token is genuinely invalid/expired/banned). Any other
  // failure (network blip, transient 500) should NOT silently log the
  // user out of a perfectly valid session — leave the token in place so
  // the next request or a page refresh can succeed normally.
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api.get('/user/profile')
      .then((res) => setUser(res.data))
      .catch((error) => {
        const status = error?.response?.status;
        if (status === 401 || status === 403) {
          removeAuthToken();
        } else {
          console.error('Session restore failed (will retry on next request):', error);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // ---------- Google Login ----------
  const loginWithGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const idToken = await result.user.getIdToken();
      const { data } = await api.post('/auth/verify-token', { idToken });

      if (data.isNew) {
        setPendingToken(data.token);
        setShowRoleSelector(true);
      } else {
        setAuthToken(data.token);
        setUser(data.user);
        redirectAfterLogin(data.user);
      }
    } catch (error) {
      if (isSilentAuthError(error)) return; // user closed the popup — not a real error
      console.error('Google login failed:', error);
      throw new Error(getAuthErrorMessage(error, 'Google sign-in failed. Please try again.'));
    }
  };

  // ---------- Email/Password Login ----------
  const loginWithEmail = async (email, password) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await result.user.getIdToken();
      const { data } = await api.post('/auth/verify-token', { idToken });

      if (data.isNew) {
        setPendingToken(data.token);
        setShowRoleSelector(true);
      } else {
        setAuthToken(data.token);
        setUser(data.user);
        redirectAfterLogin(data.user);
      }
    } catch (error) {
      console.error('Email login failed:', error);
      throw new Error(getAuthErrorMessage(error, 'Sign-in failed. Please check your details and try again.'));
    }
  };

  // ---------- Email/Password Sign Up ----------
  const signupWithEmail = async (name, email, password, phone, age, gender) => {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      const idToken = await result.user.getIdToken();

      const { data } = await api.post('/auth/register', {
        idToken,
        phoneNumber: phone,
        name,
        age: Number(age),
        gender,
      });
      setAuthToken(data.token);
      setUser(data.user);
      router.push('/dashboard');
    } catch (error) {
      console.error('Signup failed:', error);
      throw new Error(getAuthErrorMessage(error, 'Registration failed. Please try again.'));
    }
  };

  // ---------- Set a password on the current (Google) account ----------
  // Email/password is no longer a way to CREATE an account (see the
  // trust/verification overhaul — signupWithEmail above is kept only as
  // dead code the frontend no longer calls, not deleted outright, in
  // case anything server-side still references it). This is the actual
  // replacement: someone who's already signed in via Google can add a
  // password to that SAME account from their profile settings, so they
  // can also log in with email+password later — via Firebase's
  // linkWithCredential, not createUserWithEmailAndPassword, which is
  // the critical difference: the latter would make a brand-new,
  // separate Firebase user with no history, while this attaches a
  // second sign-in method to the account they already have.
  const setAccountPassword = async (password) => {
    if (!auth.currentUser) {
      throw new Error('You need to be signed in to set a password.');
    }
    try {
      const email = auth.currentUser.email;
      if (!email) {
        throw new Error('Your account has no email on file to set a password for.');
      }
      const credential = EmailAuthProvider.credential(email, password);
      await linkWithCredential(auth.currentUser, credential);
    } catch (error) {
      // 'auth/provider-already-linked' / 'auth/credential-already-in-use'
      // means a password already exists on this account — treat that as
      // "you already have one, update it isn't supported by this
      // action" rather than a generic failure, since it's a genuinely
      // different situation from every other error here.
      if (error.code === 'auth/provider-already-linked' || error.code === 'auth/credential-already-in-use') {
        throw new Error('This account already has a password set.');
      }
      throw new Error(getAuthErrorMessage(error, 'Could not set a password. Please try again.'));
    }
  };

  // ---------- Role Selection ----------
  const handleRoleSelection = async (role) => {
    try {
      const { data } = await api.post('/auth/set-role', { role }, {
        headers: { Authorization: `Bearer ${pendingToken}` }
      });
      setAuthToken(data.token);
      setUser(data.user);
      setShowRoleSelector(false);
      redirectAfterLogin(data.user);
    } catch (error) {
      console.error('Role selection failed:', error);
      // Re-throw a clean message — RoleSelector catches this and shows
      // it inline, with the relevant button's pending state cleared so
      // the user can retry instead of being stuck on a frozen modal.
      throw new Error(getAuthErrorMessage(error, 'Could not save your selection. Please try again.'));
    }
  };

  // ---------- Onboarding interest popup ----------
  // Shown once, after login/role-selection/profile-completion are all
  // done — a multi-step wizard (purpose, vehicle interest, budget, how
  // they heard about us, whether they want to post a vehicle). Doesn't
  // block getting into the app the way RoleSelector does — every step,
  // and the whole flow, can be skipped. Both "save" and "skip" hit the
  // same endpoint (skip just sends blank values) so preferences.completedAt
  // gets set either way and this never shows twice. See
  // PreferencesPopup.jsx and models/User.js SECTION 3.
  const showPreferencesPopup =
    !!user && !user.needsProfileCompletion && !showRoleSelector && !user.preferences?.completedAt;

  const savePreferences = async (payload) => {
    const { data } = await api.put('/user/preferences', payload);
    updateUser({ preferences: data.preferences });
    // If they just told us "yes, I want to post my vehicle," take them
    // straight into the listing form instead of leaving them to find it
    // themselves — the whole point of asking was to act on the answer.
    if (payload.wantsToSell === true) {
      router.push('/listing/new');
    }
  };
  // Skip deliberately does NOT redirect — a skip means "don't ask me
  // anything," not "yes, take me to post a listing."
  const skipPreferences = async (payload) => {
    const { data } = await api.put('/user/preferences', payload);
    updateUser({ preferences: data.preferences });
  };

  // ---------- Redirect based on profile completeness and role ----------
  const redirectAfterLogin = (userData) => {
    if (userData.needsProfileCompletion) {
      router.push('/complete-profile');
    } else {
      router.push('/dashboard');
    }
  };

  const logout = () => {
    removeAuthToken();
    setUser(null);
    router.push('/');
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : updatedFields));
  };

  return (
    <AuthContext.Provider value={{
      user, loading, loginWithGoogle, loginWithEmail, signupWithEmail, setAccountPassword,
      logout, isAuthenticated: !!user, showRoleSelector, handleRoleSelection,
      updateUser, showPreferencesPopup, savePreferences, skipPreferences,
      needsProfileCompletion: !!user?.needsProfileCompletion,
      isAdmin: !!user?.isAdmin,
    }}>
      {children}
      {showRoleSelector && <RoleSelector onSelect={handleRoleSelection} />}
      {showPreferencesPopup && <PreferencesPopup onSave={savePreferences} onSkip={skipPreferences} />}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);