import { Router } from 'express';
import { paymentService } from '../services/payment.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get('/config', (_req, res) => {
  return sendSuccess(res, {
    message: 'Payment gateway config fetched',
    data: paymentService.getPublicGatewayConfig(),
  });
});

router.post('/webhook', async (req, res, next) => {
  try {
    const result = await paymentService.handleRazorpayWebhook({
      rawBody: req.rawBody || JSON.stringify(req.body || {}),
      signature: req.get('x-razorpay-signature'),
      eventIdHeader: req.get('x-razorpay-event-id'),
      payload: req.body,
    });
    return sendSuccess(res, {
      message: result.alreadyProcessed
        ? 'Duplicate webhook event ignored idempotently'
        : 'Webhook processed successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
