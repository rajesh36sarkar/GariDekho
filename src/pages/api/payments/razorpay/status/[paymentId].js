import { authenticate } from '@/middleware/auth';
import dbConnect from '@/lib/mongodb';
import Payment from '@/models/Payment';
import { getRazorpayOrderStatus } from '@/lib/razorpay';
import { settlePayment } from '@/lib/paymentEffects';

// Fallback poll — used if the client-side verify.js call never landed
// (e.g. the browser tab closed mid-checkout before the Checkout.js
// success handler fired). Re-asks Razorpay directly via the Orders API
// rather than trusting anything the client claims.
const handler = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  const { paymentId } = req.query;
  await dbConnect();

  const payment = await Payment.findById(paymentId);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  if (payment.user.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'Not your payment' });
  }

  if (payment.status !== 'pending') {
    return res.json({ status: payment.status, type: payment.type, listingId: payment.listing || null });
  }

  if (!payment.razorpayOrderId) {
    return res.json({ status: 'pending', type: payment.type, note: 'Payment was never started with Razorpay.' });
  }

  try {
    const razorpayStatus = await getRazorpayOrderStatus(payment.razorpayOrderId);
    const settled = await settlePayment(payment.merchantOrderId, razorpayStatus.state, razorpayStatus);
    // Re-read is needed here specifically for listing_post: settlePayment
    // calls grantPurchasedEffect, which is what actually sets
    // payment.listing (see paymentEffects.js) — the `payment` doc loaded
    // at the top of this handler was fetched BEFORE that happened, so it
    // doesn't have it yet. Every other payment type doesn't need this
    // (their listing/tier fields, if any, existed from the moment the
    // payment was created), but re-reading unconditionally here is
    // simpler and cheaper than special-casing just this one type.
    const fresh = await Payment.findById(paymentId).select('listing');
    return res.json({ status: settled?.status || payment.status, type: payment.type, listingId: fresh?.listing || null });
  } catch (err) {
    console.error('Razorpay status check failed:', err.message);
    // Don't mark it failed just because the status API hiccuped — leave it
    // pending so the user (or a retry) can check again shortly.
    return res.json({ status: 'pending', type: payment.type, note: 'Could not confirm yet — try refreshing in a moment.' });
  }
};

export default authenticate(handler);
