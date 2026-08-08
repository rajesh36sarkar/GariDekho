import mongoose from 'mongoose';

// One document per chat message. Conversations are NOT a separate
// collection — a thread is identified by the (buyer, dealer, vehicle)
// triple, the same scoping Lead already uses (Phase 1.4). A buyer
// messaging the same dealer about two different vehicles gets two
// separate threads, which is the right behavior: the context of "the
// Honda Shine" and "the TVS Raider" shouldn't blur together, and it
// means a chat thread can reuse the exact Lead a Call/WhatsApp contact
// would have created (see /api/messages/index.js).
//
// Deliberately dealer-only, same reasoning as Lead: an individual
// seller's listing doesn't get an in-app chat thread — Call/WhatsApp
// already cover that, and this is dealer CRM-adjacent infrastructure.
//
// Polling, not WebSockets — this app deploys to Vercel (see
// package.json's plain `next start`, no custom server), whose
// serverless functions can't hold a persistent WebSocket connection
// without a separate real-time service (Pusher/Ably/etc) that was never
// part of this project's stated stack. GET /api/messages supports a
// `since` param specifically so the client can poll efficiently
// (only fetch what's new) rather than re-fetching the whole thread
// every time — see ChatThread.jsx for the polling interval.
const messageSchema = new mongoose.Schema({
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  dealer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // always equals buyer or dealer above
  body: { type: String, required: true, maxlength: 2000 },
  readAt: { type: Date, default: null }, // set when the OTHER party (not sender) has seen it
}, { timestamps: true });

// Primary thread-fetch query: "this (buyer, dealer, vehicle) thread,
// oldest first" (chat reads top-to-bottom) — and its `since` variant for
// polling (see GET /api/messages).
messageSchema.index({ buyer: 1, dealer: 1, vehicle: 1, createdAt: 1 });
// Inbox query: "every thread involving this user, most recent activity
// first" — used from both the buyer and dealer side, so indexed on both
// fields separately rather than only from the dealer's perspective.
messageSchema.index({ dealer: 1, createdAt: -1 });
messageSchema.index({ buyer: 1, createdAt: -1 });

export default mongoose.models.Message || mongoose.model('Message', messageSchema);
