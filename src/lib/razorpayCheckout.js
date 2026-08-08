// Client-side helper for Razorpay's Checkout.js modal. Loads the script
// once (cached on window), then opens the modal for a given order.
//
// Usage (see SubscribeButton.jsx / ListingDetail.jsx):
//   const { data } = await api.post('/payments/razorpay/initiate', { type });
//   await openRazorpayCheckout({
//     order: data,
//     prefill: { name: user.name, contact: user.phone, email: user.email },
//     onSuccess: async (result) => {
//       await api.post('/payments/razorpay/verify', { paymentId: data.paymentId, ...result });
//     },
//     onDismiss: () => setLoading(false),
//   });

let scriptLoadPromise = null;

function loadCheckoutScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Razorpay checkout can only run in the browser'));
  if (window.Razorpay) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null; // allow retry on a later attempt
      reject(new Error('Could not load Razorpay checkout. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
  return scriptLoadPromise;
}

/**
 * @param {Object} params
 * @param {Object} params.order - the { orderId, amount, currency, keyId } response from /payments/razorpay/initiate
 * @param {Object} [params.prefill] - { name, contact, email } to prefill the checkout form
 * @param {string} [params.name] - shown as the merchant name in the modal
 * @param {(result: { razorpay_order_id, razorpay_payment_id, razorpay_signature }) => void} params.onSuccess
 * @param {() => void} [params.onDismiss] - called if the buyer closes the modal without paying
 */
export async function openRazorpayCheckout({ order, prefill, name, onSuccess, onDismiss }) {
  await loadCheckoutScript();

  const rzp = new window.Razorpay({
    key: order.keyId,
    amount: order.amount,
    currency: order.currency,
    order_id: order.orderId,
    name: name || 'GariDekho',
    prefill: prefill || {},
    theme: { color: '#0f172a' },
    handler: (result) => onSuccess(result),
    modal: {
      ondismiss: () => onDismiss?.(),
    },
  });

  rzp.on('payment.failed', () => onDismiss?.());
  rzp.open();
}
