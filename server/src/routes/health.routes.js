import { Router } from 'express';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { isEmailConfigured } from '../config/email.js';
import env from '../config/env.js';
import { isPaymentGatewayConfigured } from '../config/payment.js';
import { checkDatabaseConnection } from '../config/prisma.js';
import validate from '../middleware/validate.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { healthEchoBodySchema } from '../validators/common.validator.js';

const router = Router();

router.get('/health', (_req, res) => {
  return sendSuccess(res, {
    message: 'KhelSetu Phase 1 API is running',
    data: {
      service: 'khelsetu-server',
      phase: 'Phase 1 - Project Foundation & Architecture',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      integrations: {
        cloudinary: isCloudinaryConfigured(),
        email: isEmailConfigured(),
        payments: isPaymentGatewayConfigured(),
      },
    },
  });
});

router.get('/health/db', async (_req, res) => {
  const dbStatus = await checkDatabaseConnection();
  return sendSuccess(res, {
    statusCode: dbStatus.connected ? 200 : 503,
    message: dbStatus.connected ? 'PostgreSQL + Prisma connected' : 'Database not connected',
    data: dbStatus,
  });
});

// Foundation verification endpoint for standardized Zod validation & response envelope
router.post('/health/validate-test', validate({ body: healthEchoBodySchema }), (req, res) => {
  return sendSuccess(res, {
    message: 'Request validation passed',
    data: { echoed: req.body.message },
  });
});

export default router;
