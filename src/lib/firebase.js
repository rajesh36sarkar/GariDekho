import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  // Added for Firebase Cloud Messaging (push notifications) — auth alone
  // only needed the two fields above, but FCM needs the rest to route a
  // push to the right Firebase project.
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Validate config before calling initializeApp(). Without this, a
// missing/blank env var (most commonly NEXT_PUBLIC_FIREBASE_API_KEY —
// e.g. .env.local was never created, or was created/edited after the dev
// server was already running and it wasn't restarted) makes Firebase
// throw `auth/invalid-api-key` from deep inside its SDK, at MODULE IMPORT
// TIME. Because this file is imported by AuthContext -> _app.jsx, that
// crashes every single page with a confusing multi-frame stack trace and
// no indication of which variable is actually missing. Same class of bug
// already fixed in lib/firebase-admin.js and lib/mongodb.js (see their
// comments) — throwing one clear, actionable error here instead closes
// the same gap on the client side.
const REQUIRED_KEYS = ['apiKey', 'authDomain', 'projectId', 'messagingSenderId', 'appId'];
const missingKeys = REQUIRED_KEYS.filter((key) => !firebaseConfig[key]);

if (missingKeys.length > 0) {
  const missingEnvVars = missingKeys
    .map((key) => `NEXT_PUBLIC_FIREBASE_${key.replace(/([A-Z])/g, '_$1').toUpperCase()}`)
    .join(', ');
  throw new Error(
    `Firebase client config is incomplete — missing: ${missingEnvVars}. ` +
    'Copy .env.example to .env.local, fill in your Firebase project\'s web ' +
    'app config (Firebase Console → Project Settings → Your apps), and ' +
    'restart `npm run dev` (env vars are only read at server start).'
  );
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

/**
 * Requests notification permission (if not already granted/denied) and
 * returns an FCM registration token, or null if permission was denied or
 * this environment doesn't support it (e.g. SSR, unsupported browser).
 * Caller is responsible for POSTing the token to /api/user/fcm-token.
 */
export async function getFcmToken() {
  if (typeof window === 'undefined') return null;
  try {
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    if (!(await isSupported())) return null;

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return null;

    if (!('serviceWorker' in navigator)) return null;
    let registration = await navigator.serviceWorker.getRegistration('/firebase-messaging-sw.js');
    if (!registration) {
      registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    }
    if (!registration.active) return null;

    const messaging = getMessaging(app);
    return await getToken(messaging, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
  } catch (err) {
    console.error('getFcmToken failed:', err.message);
    return null;
  }
}