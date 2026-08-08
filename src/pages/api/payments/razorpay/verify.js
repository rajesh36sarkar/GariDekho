import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Payment from '@/models/Payment';
import { verifyPaymentSignature } from '@/lib/razorpay';
import { settlePayment } from '@/lib/paymentEffects';

// The browser calls this immediately after Checkout.js's handler fires
// with { razorpay_payment_id, razorpay_order_id, razorpay_signature } (see
// SubscribeButton.jsx / ListingDetail.jsx). We never trust that payload as
// given — anyone could POST a fake "success" here — so we always
// recompute the HMAC signature server-side before granting anything.
//
// This is Razorpay's equivalent of PhonePe's status-poll page: the
// buyer-facing confirmation path. webhook.js is the belt-and-braces
// server-to-server path in case this call never lands (tab closed, network
// drop mid-checkout, etc).
const handler = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  await dbConnect();

  const { paymentId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

  const payment = await Payment.findById(paymentId);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  if (payment.user.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'Not your payment' });
  }

  if (payment.status !== 'pending') {
    return res.json({ status: payment.status, type: payment.type });
  }

  const valid = verifyPaymentSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  if (!valid) {
    console.warn('Razorpay verify: signature mismatch for payment', paymentId);
    return res.status(400).json({ error: 'Payment could not be verified.' });
  }

  try {
    const settled = await settlePayment(payment.merchantOrderId, 'COMPLETED', {
      razorpay_order_id,
      razorpay_payment_id,
    });
    // Re-read rather than trust the `payment` object loaded above — for
    // type === 'listing_post', grantPurchasedEffect() (called inside
    // settlePayment) is what sets payment.listing to the newly-created
    // Vehicle's id, and that happens AFTER this handler's own
    // Payment.findById ran. See the identical comment in
    // status/[paymentId].js, this route's fallback-poll sibling.
    const fresh = await Payment.findById(paymentId).select('listing');
    return res.json({ status: settled?.status || 'success', type: payment.type, listingId: fresh?.listing || null });
  } catch (err) {
    console.error('Razorpay verify settle failed:', err.message);
    // Signature was genuinely valid — leave it pending rather than failed,
    // so the status-poll fallback (or the webhook) can still settle it.
    return res.json({ status: 'pending', type: payment.type, note: 'Could not confirm yet — try refreshing in a moment.' });
  }
};

export default authenticate(handler);
