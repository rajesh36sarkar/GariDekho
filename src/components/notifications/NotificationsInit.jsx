import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getFcmToken } from '@/lib/firebase';
import api from '@/lib/api';

// Renders nothing — just asks for notification permission once a user is
// logged in, and registers whatever FCM token comes back. Silently does
// nothing if permission is denied, already asked-and-dismissed, or the
// browser doesn't support it (getFcmToken() handles all of that).
export default function NotificationsInit() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      const token = await getFcmToken();
      if (token && !cancelled) {
        api.post('/user/fcm-token', { token }).catch(() => {
          // Not worth surfacing to the user — push notifications are a
          // nice-to-have, not something worth interrupting them over.
        });
      }
    })();

    return () => { cancelled = true; };
  }, [user?._id]);

  return null;
}
