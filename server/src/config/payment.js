import crypto from 'node:crypto';
import env from './env.js';

export function isPaymentGatewayConfigured() {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

function safeTimingEqualHex(expectedHex, providedHex) {
  if (!expectedHex || !providedHex) return false;
  const a = Buffer.from(String(expectedHex), 'utf8');
  const b = Buffer.from(String(providedHex), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  if (!env.RAZORPAY_KEY_SECRET || !orderId || !paymentId || !signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeTimingEqualHex(expected, signature);
}

export function verifyRazorpayWebhookSignature(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !rawBody || !signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  return safeTimingEqualHex(expected, signature);
}

/**
 * Creates a Razorpay Order when gateway credentials exist, or a deterministic sandbox order ID in local dev.
 */
export async function createPaymentOrder({ amountInr, currency = 'INR', receipt }) {
  if (!isPaymentGatewayConfigured()) {
    return {
      gateway: 'Razorpay',
      mode: 'sandbox',
      orderId: `order_ks_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      amountPaise: Math.round(Number(amountInr) * 100),
      currency,
    };
  }

  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(Number(amountInr) * 100),
      currency,
      receipt: String(receipt).slice(0, 40),
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error?.description || 'Failed to create Razorpay order');
  }

  return {
    gateway: 'Razorpay',
    mode: 'live',
    orderId: payload.id,
    amountPaise: payload.amount,
    currency: payload.currency,
  };
}

/**
 * Executes a Razorpay refund via REST API when configured, or returns a sandbox refund reference.
 */
export async function processGatewayRefund({ gatewayPaymentId, amountInr }) {
  if (!isPaymentGatewayConfigured() || !gatewayPaymentId?.startsWith('pay_')) {
    return {
      mode: 'sandbox',
      refundId: `rfnd_ks_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    };
  }

  if (gatewayPaymentId.startsWith('pay_ks_')) {
    return {
      mode: 'sandbox',
      refundId: `rfnd_ks_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    };
  }

  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1/payments/${gatewayPaymentId}/refund`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(Number(amountInr) * 100),
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error?.description || 'Razorpay refund API error');
  }
  return { mode: 'live', refundId: payload.id };
}
