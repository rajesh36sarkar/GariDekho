import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

// Polls GET /api/messages/unread-count so BottomNav (and anywhere else
// that wants it) can show a badge — same polling philosophy as
// ChatThread.jsx (this app deploys to Vercel serverless, no persistent
// connections available, see models/Message.js). A slower interval than
// an open chat thread's own poll (60s vs 8s) since this runs globally
// on every page, not just while a conversation is actively open.
const POLL_INTERVAL_MS = 60000;

export function useUnreadMessageCount() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user?._id) {
      setCount(0);
      return;
    }
    let cancelled = false;
    const fetchCount = () => {
      api.get('/messages/unread-count').then(({ data }) => {
        if (!cancelled) setCount(data.count || 0);
      }).catch(() => { /* leave count as-is — a stale badge is fine, a broken nav isn't */ });
    };
    fetchCount();
    const interval = setInterval(fetchCount, POLL_INTERVAL_MS);
    return () => { cancelled = true; clearInterval(interval); };
  }, [user?._id]);

  return count;
}
