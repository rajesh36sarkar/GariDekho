import crypto from 'crypto';

// Razorpay "Orders" API client.
//
// Unlike PhonePe (which redirects the buyer's browser to a hosted checkout
// page and back), Razorpay's standard flow is: create an Order server-side,
// hand its orderId to the browser, the browser opens Razorpay's Checkout.js
// modal in-page, and on success the browser gets back
// { razorpay_payment_id, razorpay_order_id, razorpay_signature } which the
// server must verify before trusting it. See:
//   - createRazorpayOrder()      → called from initiate.js
//   - verifyPaymentSignature()   → called from verify.js, checks the
//                                   client's post-checkout payload is genuine
//   - verifyWebhookSignature()   → called from webhook.js, the
//                                   server-to-server confirmation (belt and
//                                   braces alongside the client verify call)
//
// You'll need, as env vars (get these from the Razorpay Dashboard →
// Settings → API Keys, and Settings → Webhooks for the webhook secret):
//   RAZORPAY_KEY_ID
//   RAZORPAY_KEY_SECRET
//   RAZORPAY_WEBHOOK_SECRET      set by YOU when you configure the webhook
//                                 URL on the dashboard; Razorpay signs every
//                                 webhook body with it (see verifyWebhookSignature)
//
// RAZORPAY_KEY_ID is also needed on the client (browser) to open the
// Checkout.js modal — expose it as NEXT_PUBLIC_RAZORPAY_KEY_ID (same value,
// separate env var, since only NEXT_PUBLIC_-prefixed vars reach the browser
// in Next.js). RAZORPAY_KEY_SECRET must never be exposed to the client.
//
// This file was written from Razorpay's public API reference rather than
// tested against a live merchant account (this build has no Razorpay
// credentials of its own) — run a full test-mode pass before taking any
// real payment with it. Razorpay's test mode uses the same API shape as
// live mode, just with test keys (rzp_test_... vs rzp_live_...), so
// switching to production later is just swapping the key pair.

const API_BASE = 'https://api.razorpay.com/v1';

function authHeader() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const basic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  return `Basic ${basic}`;
}

/**
 * Creates a Razorpay order. Returns the orderId the browser needs to open
 * the Checkout.js modal — this does NOT redirect anywhere itself, unlike
 * PhonePe's createPhonePeOrder.
 *
 * @param {Object} params
 * @param {string} params.merchantOrderId - your own unique ID (we use the
 *   Payment doc's _id), stored as Razorpay's `receipt` field for
 *   cross-reference in the dashboard
 * @param {number} params.amountRupees
 * @param {string} [params.notesLabel] - short human label, stored in `notes`
 *   for dashboard/support visibility (Razorpay has no separate "message" field)
 */
export async function createRazorpayOrder({ merchantOrderId, amountRupees, notesLabel }) {
  const res = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader(),
    },
    body: JSON.stringify({
      amount: Math.round(amountRupees * 100), // Razorpay wants paise
      currency: 'INR',
      receipt: merchantOrderId,
      notes: { label: notesLabel || 'GariDekho payment', merchantOrderId },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Razorpay order creation failed: ${res.status} ${JSON.stringify(data)}`);
  }
  return { orderId: data.id, amount: data.amount, currency: data.currency, status: data.status };
}

/**
 * Server-to-server check of an order's real payment status — call this
 * from the status-poll fallback the same way getPhonePeOrderStatus was
 * used, in case the client-side verify call or the webhook were missed.
 * Razorpay orders don't carry a single "state" field the way PhonePe's do;
 * an order is paid once it has at least one captured payment, so this
 * fetches the order's payments and derives a state from them.
 */
export async function getRazorpayOrderStatus(razorpayOrderId) {
  const res = await fetch(`${API_BASE}/orders/${razorpayOrderId}/payments`, {
    headers: { Authorization: authHeader() },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Razorpay order status check failed: ${res.status} ${JSON.stringify(data)}`);
  }
  const payments = data.items || [];
  const captured = payments.find((p) => p.status === 'captured');
  const failed = payments.length > 0 && !captured && payments.every((p) => p.status === 'failed');

  const state = captured ? 'COMPLETED' : failed ? 'FAILED' : 'PENDING';
  return { state, payments };
}

/**
 * Verifies the payload the browser hands back after Checkout.js completes.
 * This is the PRIMARY confirmation path for Razorpay (the equivalent of
 * PhonePe's getPhonePeOrderStatus call from the redirect page) — Razorpay's
 * recommended flow signs order_id|payment_id with your key secret via
 * HMAC-SHA256; if it matches what the client sent, the payment is genuine.
 * Never grant anything based on the client's payload alone before this
 * check passes.
 */
export function verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) return false;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const a = Buffer.from(razorpaySignature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Validates an incoming webhook actually came from Razorpay. Razorpay signs
 * the raw request body with your configured webhook secret (HMAC-SHA256,
 * hex-encoded) and sends it in the X-Razorpay-Signature header.
 *
 * IMPORTANT: this must be run against the raw request body string, not a
 * re-serialized JSON object — re-serializing can reorder keys or change
 * whitespace and break the signature match. See webhook.js for how the
 * raw body is captured (bodyParser disabled on that route).
 */
export function verifyWebhookSignature(rawBody, signatureHeaderValue) {
  if (!signatureHeaderValue || !rawBody) return false;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  const a = Buffer.from(signatureHeaderValue);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
