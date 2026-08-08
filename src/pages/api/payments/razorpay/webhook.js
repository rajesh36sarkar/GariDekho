import dbConnect from '@/lib/mongodb';
import { verifyWebhookSignature } from '@/lib/razorpay';
import { settlePayment } from '@/lib/paymentEffects';

// Razorpay calls this server-to-server whenever a payment's state changes.
// Configure this exact URL (https://yourdomain.com/api/payments/razorpay/webhook)
// in the Razorpay Dashboard → Settings → Webhooks, subscribed to at least
// the "payment.captured" and "payment.failed" events, along with a secret
// you invent there — that's RAZORPAY_WEBHOOK_SECRET (see lib/razorpay.js).
//
// This is treated as a hint to go check, not as ground truth by itself —
// settlePayment() applies effects, but verify.js (the client-side
// post-checkout confirmation) is the primary path, so a payment still
// resolves correctly even if this webhook is delayed, dropped, or never
// configured at all.
//
// Razorpay signs the RAW request body, so bodyParser must be disabled here
// and the body read as a raw string before any JSON.parse — parsing and
// re-serializing first (even accidentally, e.g. via the default parser)
// would change whitespace/key-order and break the signature match.
export const config = {
  api: { bodyParser: false },
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();

  const rawBody = await readRawBody(req);
  const signature = req.headers['x-razorpay-signature'];

  if (!verifyWebhookSignature(rawBody, signature)) {
    console.warn('Razorpay webhook: signature mismatch, discarding');
    return res.status(401).json({ error: 'Invalid signature' });
  }

  await dbConnect();

  try {
    const body = JSON.parse(rawBody);
    const event = body.event; // e.g. 'payment.captured', 'payment.failed'
    const payload = body.payload?.payment?.entity;
    const merchantOrderId = payload?.notes?.merchantOrderId;

    if (!merchantOrderId) {
      return res.status(400).json({ error: 'Malformed payload' });
    }

    const state = event === 'payment.captured' ? 'COMPLETED' : event === 'payment.failed' ? 'FAILED' : 'PENDING';
    await settlePayment(merchantOrderId, state, body);
    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('Razorpay webhook handling failed:', err.message);
    // Still 200 — Razorpay will retry on non-2xx, and we have the
    // client-side verify path as primary confirmation anyway, so a
    // transient DB hiccup here isn't worth a retry storm.
    return res.status(200).json({ received: true, note: 'processing error logged' });
  }
};

export default handler;
