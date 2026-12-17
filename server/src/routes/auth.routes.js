import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  loginRateLimiter,
  sensitiveAuthRateLimiter,
} from '../middleware/rateLimit.middleware.js';
import validate from '../middleware/validate.js';
import {
  changePasswordSchema,
  deactivateAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', sensitiveAuthRateLimiter, validate({ body: registerSchema }), authController.register);
router.post('/login', loginRateLimiter, validate({ body: loginSchema }), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

router.post('/verify-email', sensitiveAuthRateLimiter, validate({ body: verifyEmailSchema }), authController.verifyEmail);
router.post('/resend-verification', sensitiveAuthRateLimiter, validate({ body: resendVerificationSchema }), authController.resendVerification);
router.post('/forgot-password', sensitiveAuthRateLimiter, validate({ body: forgotPasswordSchema }), authController.forgotPassword);
router.post('/reset-password', sensitiveAuthRateLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);

router.get('/me', authenticate, authController.me);
router.post('/change-password', authenticate, validate({ body: changePasswordSchema }), authController.changePassword);
router.post('/deactivate', authenticate, validate({ body: deactivateAccountSchema }), authController.deactivate);

export default router;
