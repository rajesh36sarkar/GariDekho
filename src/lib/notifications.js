import admin from '@/lib/firebase-admin';
import User from '@/models/User';

/**
 * Sends a push notification to every FCM token registered for a user (see
 * /api/user/fcm-token — a user can have several, one per browser/device).
 * Silently prunes any token Firebase reports as no-longer-valid so the list
 * doesn't grow stale forever. Never throws — a failed/undeliverable push
 * should never break the calling request (e.g. a rating submission).
 *
 * @param {string} userId
 * @param {{title: string, body: string, data?: Record<string,string>}} notification
 */
export async function notifyUser(userId, { title, body, data = {} }) {
  try {
    const user = await User.findById(userId).select('fcmTokens');
    if (!user?.fcmTokens?.length) return;

    const response = await admin.messaging().sendEachForMulticast({
      tokens: user.fcmTokens,
      notification: { title, body },
      data,
      webpush: { fcmOptions: { link: '/' } },
    });

    const deadTokens = user.fcmTokens.filter((_, i) => {
      const r = response.responses[i];
      return !r.success && ['messaging/invalid-registration-token', 'messaging/registration-token-not-registered'].includes(r.error?.code);
    });
    if (deadTokens.length) {
      await User.findByIdAndUpdate(userId, { $pull: { fcmTokens: { $in: deadTokens } } });
    }
  } catch (err) {
    // Notifications are a nice-to-have, not a hard requirement — log and
    // move on rather than letting a Firebase/network hiccup fail the
    // request that triggered it (payment succeeding, rating saved, etc).
    console.error('notifyUser failed', err.message);
  }
}
