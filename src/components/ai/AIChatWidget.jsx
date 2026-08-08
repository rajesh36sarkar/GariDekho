import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useCompare } from '@/context/CompareContext';
import { useRouter } from 'next/router';

function SuggestedListing({ listing }) {
  return (
    <Link href={`/listing/${listing.id}`} className="flex gap-2 bg-white border rounded-lg p-2 hover:shadow-card transition-shadow">
      <div className="w-14 h-14 rounded-md bg-ink-100 shrink-0 overflow-hidden">
        {listing.photoUrl && <img src={listing.photoUrl} alt="" className="w-full h-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate">{listing.brand} {listing.model} {listing.year ? `· ${listing.year}` : ''}</p>
        <p className="text-sm text-accent-600 font-bold">₹{listing.price?.toLocaleString('en-IN')}</p>
        <div className="flex gap-1 mt-0.5">
          {listing.isBoosted && <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-700 font-medium">★ Boosted</span>}
          {listing.isVerifiedDealer && <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-100 text-brand-700 font-medium">Verified dealer</span>}
          {listing.district && <span className="text-[10px] px-1.5 py-0.5 rounded bg-ink-100 text-ink-500">{listing.district}</span>}
        </div>
      </div>
    </Link>
  );
}

export default function AIChatWidget() {
  const { t } = useTranslation();
  const router = useRouter();
  const { ids: compareIds } = useCompare();
  // CompareBar (components/compare/CompareBar.jsx) renders fixed at
  // bottom-16 on mobile whenever 1+ vehicles are selected, EXCEPT on the
  // /compare page itself (same exclusion CompareBar applies to itself).
  // Without accounting for this, this widget's own fixed-bottom button/
  // panel would render on top of CompareBar's full-width bar whenever
  // both are visible at once — a real, reachable overlap since neither
  // component knew about the other before this fix.
  const compareBarShowing = compareIds.length > 0 && router.pathname !== '/compare';
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]); // { role, content, listings? }
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, open]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    const history = messages.map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setSending(true);
    try {
      const { data } = await api.post('/ai/chat', { message: text, history });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply, listings: data.listings }]);
    } catch (err) {
      const errMsg = err.response?.data?.error || "Sorry, I couldn't reach the assistant right now.";
      setMessages((prev) => [...prev, { role: 'assistant', content: errMsg }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {open && (
        <div className={`fixed right-4 md:bottom-6 md:right-6 z-50 w-[92vw] max-w-sm h-[80vh] max-h-[360px] bg-white rounded-2xl shadow-2xl border flex flex-col overflow-hidden ${compareBarShowing ? 'bottom-[23vh]' : 'bottom-[17vh]'}`}>
          <div className="bg-brand-600 text-white px-4 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <img src="/brand/logo2.png" alt="" className="w-8 h-8 rounded-full" />
              <div>
                <p className="font-semibold text-sm leading-tight">GariDekho AI</p>
                <p className="text-[11px] text-white/70 leading-tight">Ask in English, বাংলা, or हिंदी</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/80 hover:text-white text-xl leading-none">×</button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3 bg-ink-50">
            {messages.length === 0 && (
              <p className="text-sm text-ink-400 text-center mt-8 px-4">
                Try: &quot;Honda bike under 40000 in Nadia&quot; or &quot;family car for daily commute, budget 3 lakh&quot;
              </p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={`max-w-[85%] ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-white border text-ink-800'} rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap`}>
                  {m.content}
                  {m.listings?.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {m.listings.map((l) => <SuggestedListing key={l.id} listing={l} />)}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && <div className="flex justify-start"><div className="bg-white border rounded-2xl px-3 py-2 text-sm text-ink-400">Thinking…</div></div>}
          </div>

          <div className="p-2 border-t flex gap-2 shrink-0">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder="What are you looking for?"
              className="flex-1 border rounded-full px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-300"
            />
            <button
              onClick={send}
              disabled={sending || !input.trim()}
              className="w-9 h-9 rounded-full bg-accent-500 text-white flex items-center justify-center shrink-0 disabled:opacity-40"
              aria-label="Send"
            >
              ➤
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className={`fixed right-4 md:bottom-6 md:right-6 z-50 w-14 h-14 rounded-full bg-brand-600 text-white shadow-2xl flex items-center justify-center text-2xl hover:bg-brand-700 transition-colors ${compareBarShowing ? 'bottom-[15vh]' : 'bottom-[9vh]'}`}
        aria-label="Open AI assistant"
      >
        {open ? '×' : '💬'}
      </button>
    </>
  );
}
