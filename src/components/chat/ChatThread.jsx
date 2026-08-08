import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

// How often to poll for new messages while a thread is open. This app
// deploys to Vercel with no persistent-connection support (see
// models/Message.js's header comment), so polling is the correct
// approach here, not a fallback — 8s balances "feels responsive while a
// conversation is active" against not hammering the API for what's
// still a low-traffic regional marketplace, not a high-frequency chat
// app. Only polls while the tab is visible (see the visibilitychange
// handler below) so a background tab doesn't keep polling forever.
const POLL_INTERVAL_MS = 8000;

/**
 * @param {Object} props
 * @param {string} props.vehicleId
 * @param {string} props.buyerId - required when rendered from the DEALER
 *   side (replying to a specific buyer's thread); omit when rendered
 *   from the buyer's own side, where it defaults to themselves server-side.
 * @param {string} [props.dealerName] - shown in the thread header when the buyer is viewing
 */
export default function ChatThread({ vehicleId, buyerId, dealerName }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const lastFetchedAt = useRef(null);
  const bottomRef = useRef(null);
  const isDealer = user?.role === 'dealer';

  const fetchThread = useCallback(async (isPoll) => {
    try {
      const params = { vehicleId };
      if (buyerId) params.buyerId = buyerId;
      if (isPoll && lastFetchedAt.current) params.since = lastFetchedAt.current;

      const { data } = await api.get('/messages/thread', { params });
      if (data.messages.length > 0) {
        lastFetchedAt.current = data.messages[data.messages.length - 1].createdAt;
        setMessages((prev) => (isPoll ? [...prev, ...data.messages] : data.messages));
      } else if (!isPoll) {
        setMessages([]);
      }
    } catch (err) {
      if (!isPoll) setError(err.response?.data?.error || t('actionFailed'));
    } finally {
      if (!isPoll) setLoading(false);
    }
  }, [vehicleId, buyerId, t]);

  useEffect(() => {
    fetchThread(false);
  }, [fetchThread]);

  // Poll only while the tab/panel is actually visible — no point
  // hitting the API every 8s for a chat window nobody's looking at.
  useEffect(() => {
    let interval = null;
    const startPolling = () => {
      if (interval) return;
      interval = setInterval(() => fetchThread(true), POLL_INTERVAL_MS);
    };
    const stopPolling = () => {
      if (interval) clearInterval(interval);
      interval = null;
    };
    const handleVisibility = () => (document.hidden ? stopPolling() : startPolling());

    startPolling();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const send = async () => {
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    try {
      const { data } = await api.post('/messages', { vehicleId, buyerId, body: trimmed });
      setMessages((prev) => [...prev, data.message]);
      lastFetchedAt.current = data.message.createdAt;
      setInput('');
    } catch (err) {
      setError(err.response?.data?.error || t('actionFailed'));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="border rounded-xl overflow-hidden flex flex-col h-96 bg-white">
      <div className="px-3 py-2 border-b bg-ink-50 text-sm font-semibold text-ink-700">
        {isDealer ? t('chatWithBuyer') : (dealerName ? `${t('chatWith')} ${dealerName}` : t('chat'))}
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading ? (
          <p className="text-sm text-ink-400 text-center mt-8">{t('loading')}</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-ink-400 text-center mt-8">{t('noMessagesYet')}</p>
        ) : (
          messages.map((m) => {
            const isMine = m.sender === user?._id;
            return (
              <div key={m._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-2xl px-3 py-1.5 text-sm ${isMine ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-800'}`}>
                  {m.body}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
      {error && <p className="text-xs text-red-600 px-3 py-1">{error}</p>}
      <div className="flex items-center gap-2 p-2 border-t">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('typeMessage')}
          maxLength={2000}
          className="flex-1 border rounded-full px-3 py-1.5 text-sm"
        />
        <button
          onClick={send}
          disabled={sending || !input.trim()}
          className="text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-50 px-4 py-1.5 rounded-full"
        >
          {t('send')}
        </button>
      </div>
    </div>
  );
}
