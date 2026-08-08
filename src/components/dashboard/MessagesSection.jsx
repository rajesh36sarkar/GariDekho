import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import Spinner from '@/components/ui/Spinner';
import ChatThread from '@/components/chat/ChatThread';

// Dealer-only inbox — one row per buyer conversation across all their
// listings (see GET /api/messages/conversations). Selecting a row opens
// that thread inline using the same ChatThread component the buyer side
// uses, just with buyerId passed explicitly since a dealer has many
// buyers per vehicle.
export default function MessagesSection() {
  const { t } = useTranslation();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null); // { buyerId, vehicleId }

  const fetchConversations = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/messages/conversations');
      setConversations(data.conversations || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchConversations(); }, [fetchConversations]);

  if (loading) return <Spinner />;

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">{t('messages')}</h2>
      {conversations.length === 0 ? (
        <p className="text-ink-500">{t('noConversationsYet')}</p>
      ) : (
        <div className="grid md:grid-cols-[280px_1fr] gap-4">
          {/* On mobile, showing both list and thread stacked would mean
              scrolling past the whole list every time just to see the
              thread you tapped, with no way back except scrolling back
              up — so below md, only one pane shows at a time, switched
              via the back button in the thread pane. Desktop keeps both
              visible side by side since there's room for it. */}
          <div className={`space-y-1.5 max-h-96 overflow-y-auto ${selected ? 'hidden md:block' : ''}`}>
            {conversations.map((c) => {
              const isSelected = selected?.buyerId === c.buyerId && selected?.vehicleId === c.vehicleId;
              return (
                <button
                  key={`${c.buyerId}:${c.vehicleId}`}
                  onClick={() => setSelected({ buyerId: c.buyerId, vehicleId: c.vehicleId })}
                  className={`w-full text-left p-2.5 rounded-lg transition ${isSelected ? 'bg-brand-50 ring-1 ring-brand-200' : 'hover:bg-ink-50'}`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-ink-800 truncate">{c.otherParty?.name || t('buyer')}</p>
                    {c.unreadCount > 0 && (
                      <span className="bg-brand-700 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 shrink-0">{c.unreadCount}</span>
                    )}
                  </div>
                  <p className="text-xs text-ink-400 truncate">{c.vehicle?.brand} {c.vehicle?.model}</p>
                  <p className="text-xs text-ink-400 truncate mt-0.5">{c.lastMessage}</p>
                </button>
              );
            })}
          </div>
          <div className={selected ? '' : 'hidden md:block'}>
            {selected ? (
              <>
                <button
                  onClick={() => setSelected(null)}
                  className="md:hidden flex items-center gap-1 text-sm font-medium text-ink-500 mb-2"
                >
                  ← {t('backToConversations')}
                </button>
                <ChatThread vehicleId={selected.vehicleId} buyerId={selected.buyerId} />
              </>
            ) : (
              <div className="border rounded-xl h-96 flex items-center justify-center text-ink-400 text-sm">
                {t('selectConversation')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
