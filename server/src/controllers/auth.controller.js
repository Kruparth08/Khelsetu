import env from '../config/env.js';
import { authService } from '../services/auth.service.js';
import { userService } from '../services/user.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';
import { clearAuthCookies, setAuthCookies } from '../utils/jwt.js';

export const authController = {
  async register(req, res, next) {
    try {
      const result = await authService.register(req.body, { ipAddress: req.ip });
      return sendCreated(res, {
        message: 'Registration successful. Please verify your email address to sign in.',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async login(req, res, next) {
    try {
      const result = await authService.login(req.body, {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      setAuthCookies(res, {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
      return sendSuccess(res, {
        message: 'Signed in successfully',
        data: {
          user: result.user,
          redirectTo: result.redirectTo,
        },
      });
    } catch (err) {
      return next(err);
    }
  },

  async refresh(req, res, next) {
    try {
      const rawRefreshToken = req.cookies?.[env.REFRESH_COOKIE_NAME];
      const result = await authService.refreshSession(rawRefreshToken);
      setAuthCookies(res, {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
      return sendSuccess(res, {
        message: 'Session refreshed',
        data: { user: result.user },
      });
    } catch (err) {
      clearAuthCookies(res);
      return next(err);
    }
  },

  async logout(req, res, next) {
    try {
      const rawRefreshToken = req.cookies?.[env.REFRESH_COOKIE_NAME];
      await authService.logout(rawRefreshToken, {
        actorId: req.user?.id || null,
        ipAddress: req.ip,
      });
      clearAuthCookies(res);
      return sendSuccess(res, { message: 'Signed out successfully' });
    } catch (err) {
      return next(err);
    }
  },

  async verifyEmail(req, res, next) {
    try {
      const user = await authService.verifyEmail(req.body, { ipAddress: req.ip });
      return sendSuccess(res, {
        message: 'Email address verified successfully. You can now sign in.',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async resendVerification(req, res, next) {
    try {
      const result = await authService.resendVerification(req.body);
      return sendSuccess(res, {
        message: result.alreadyVerified
          ? 'This account is already verified. You can sign in.'
          : 'If an unverified account matches that email, a verification link has been sent.',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async forgotPassword(req, res, next) {
    try {
      const result = await authService.forgotPassword(req.body, { ipAddress: req.ip });
      return sendSuccess(res, {
        message:
          'If an active account exists with that email, a password reset link has been sent.',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async resetPassword(req, res, next) {
    try {
      await authService.resetPassword(req.body, { ipAddress: req.ip });
      clearAuthCookies(res);
      return sendSuccess(res, {
        message: 'Password has been reset successfully. Please sign in with your new password.',
      });
    } catch (err) {
      return next(err);
    }
  },

  async me(req, res, next) {
    try {
      const user = await userService.getProfile(req.user.id);
      return sendSuccess(res, {
        message: 'Authenticated user fetched',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async changePassword(req, res, next) {
    try {
      await authService.changePassword(req.user.id, req.body, { ipAddress: req.ip });
      clearAuthCookies(res);
      return sendSuccess(res, {
        message: 'Password changed successfully. Please sign in again.',
      });
    } catch (err) {
      return next(err);
    }
  },

  async deactivate(req, res, next) {
    try {
      await authService.deactivateAccount(req.user.id, req.body, { ipAddress: req.ip });
      clearAuthCookies(res);
      return sendSuccess(res, {
        message: 'Your account has been deactivated.',
      });
    } catch (err) {
      return next(err);
    }
  },
};
