import { rateLimit } from 'express-rate-limit';
import { sendError } from '../utils/apiResponse.js';

function createAuthRateLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    handler: (req, res) =>
      sendError(res, {
        statusCode: 429,
        message,
        code: 'RATE_LIMIT_EXCEEDED',
        requestId: req.requestId,
      }),
  });
}

export const loginRateLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many login attempts. Please try again in 15 minutes.',
});

export const sensitiveAuthRateLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many requests to authentication endpoint. Please try again later.',
});
