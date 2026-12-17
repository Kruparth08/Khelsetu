import env from '../config/env.js';
import {
  isPaymentGatewayConfigured,
  verifyRazorpayWebhookSignature,
} from '../config/payment.js';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { sha256, toIdString } from '../utils/crypto.js';
import { makeQrTokenBundle } from '../utils/qrPass.js';

export const paymentService = {
  getPublicGatewayConfig() {
    return {
      gateway: 'Razorpay',
      configured: isPaymentGatewayConfigured(),
      keyId: isPaymentGatewayConfigured() ? env.RAZORPAY_KEY_ID : null,
      webhookConfigured: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
    };
  },

  /**
   * Idempotent Razorpay webhook handler validating HMAC signatures against raw request bytes.
   */
  async handleRazorpayWebhook({ rawBody, signature, eventIdHeader, payload }) {
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      throw new AppError('Invalid payment webhook signature', 401, {
        code: 'INVALID_WEBHOOK_SIGNATURE',
      });
    }

    const eventType = payload?.event || 'unknown';
    const eventKey =
      eventIdHeader ||
      payload?.payload?.payment?.entity?.id ||
      `${eventType}:${sha256(rawBody).slice(0, 32)}`;

    const existing = await prisma.paymentWebhookLog.findUnique({
      where: { eventKey: `${eventType}:${eventKey}` },
    });
    if (existing) {
      return { alreadyProcessed: true, eventType };
    }

    const paymentEntity = payload?.payload?.payment?.entity;
    const refundEntity = payload?.payload?.refund?.entity;

    await prisma.$transaction(async (tx) => {
      await tx.paymentWebhookLog.create({
        data: {
          eventKey: `${eventType}:${eventKey}`,
          eventType,
          payload: payload || {},
        },
      });

      if (eventType === 'payment.captured' && paymentEntity?.order_id) {
        const payment = await tx.payment.findFirst({
          where: { gatewayOrderId: paymentEntity.order_id },
          include: { registration: true },
        });
        if (payment && payment.status !== 'Success') {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: 'Success',
              gatewayPaymentId: paymentEntity.id,
              paidAt: new Date(),
            },
          });

          if (payment.registration && payment.registration.status !== 'Confirmed') {
            const qr = makeQrTokenBundle(payment.registration.registrationCode);
            await tx.registration.update({
              where: { id: payment.registration.id },
              data: {
                status: 'Confirmed',
                qrTokenHash: qr.qrTokenHash,
                qrTokenPreview: qr.qrTokenPreview,
              },
            });
            await tx.event.update({
              where: { id: payment.eventId },
              data: { registeredCount: { increment: 1 } },
            });
            await tx.registrationStatusHistory.create({
              data: {
                registrationId: payment.registration.id,
                previousStatus: payment.registration.status,
                newStatus: 'Confirmed',
                remarks: `Confirmed via verified webhook (${eventType}).`,
              },
            });
          }
        }
      } else if (eventType === 'payment.failed' && paymentEntity?.order_id) {
        await tx.payment.updateMany({
          where: { gatewayOrderId: paymentEntity.order_id, status: 'Pending' },
          data: { status: 'Failed', gatewayPaymentId: paymentEntity.id || null },
        });
      } else if (eventType === 'refund.processed' && refundEntity?.payment_id) {
        const payment = await tx.payment.findFirst({
          where: { gatewayPaymentId: refundEntity.payment_id },
        });
        if (payment) {
          await tx.payment.update({
            where: { id: payment.id },
            data: { status: 'Refunded' },
          });
          await tx.refundRequest.updateMany({
            where: { paymentId: payment.id, status: { in: ['Requested', 'Approved'] } },
            data: {
              status: 'Processed',
              gatewayRefundId: refundEntity.id,
              processedAt: new Date(),
            },
          });
        }
      }
    });

    await recordAuditLog({
      action: 'PAYMENT_WEBHOOK_PROCESSED',
      entityType: 'PaymentWebhookLog',
      entityId: toIdString(eventKey),
      details: { eventType },
    });

    return { alreadyProcessed: false, eventType };
  },
};
