import env from '../config/env.js';
import { isEmailConfigured, sendMail } from '../config/email.js';
import prisma from '../config/prisma.js';
import { authRepository } from '../repositories/auth.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import {
  generateOpaqueToken,
  hashPassword,
  serializeUser,
  sha256,
  verifyPassword,
} from '../utils/crypto.js';
import {
  parseDurationMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import logger from '../utils/logger.js';

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

const ROLE_DASHBOARD_PATHS = {
  Admin: '/admin',
  Organizer: '/organizer',
  Participant: '/participant',
  Volunteer: '/volunteer',
};

export function resolveRedirectPath(roles = []) {
  for (const role of ['Admin', 'Organizer', 'Participant', 'Volunteer']) {
    if (roles.includes(role)) {
      return ROLE_DASHBOARD_PATHS[role];
    }
  }
  return '/';
}

async function sendVerificationEmail({ user, rawToken }) {
  const verifyUrl = `${env.CLIENT_URL.replace(/\/+$/, '')}/verify-email?token=${rawToken}`;
  const mailResult = await sendMail({
    to: user.email,
    subject: 'Verify your KhelSetu email address',
    text: `Hello ${user.firstName},\n\nVerify your KhelSetu account using the link below (valid for 24 hours):\n${verifyUrl}\n`,
    html: `<p>Hello ${user.firstName},</p><p>Verify your KhelSetu account by clicking the link below (valid for 24 hours):</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`,
  });

  if (!mailResult.delivered && !env.isProd) {
    logger.info('Dev verification link generated (email provider not configured)', {
      email: user.email,
      verifyUrl,
    });
  }

  return {
    delivered: Boolean(mailResult.delivered),
    ...(!env.isProd && !isEmailConfigured() ? { devVerificationUrl: verifyUrl } : {}),
  };
}

async function sendPasswordResetEmail({ user, rawToken }) {
  const resetUrl = `${env.CLIENT_URL.replace(/\/+$/, '')}/reset-password?token=${rawToken}`;
  const mailResult = await sendMail({
    to: user.email,
    subject: 'Reset your KhelSetu password',
    text: `Hello ${user.firstName},\n\nUse the link below to reset your password (expires in 30 minutes):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
    html: `<p>Hello ${user.firstName},</p><p>Reset your KhelSetu password using the link below (expires in 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });

  if (!mailResult.delivered && !env.isProd) {
    logger.info('Dev password reset link generated (email provider not configured)', {
      email: user.email,
      resetUrl,
    });
  }

  return {
    delivered: Boolean(mailResult.delivered),
    ...(!env.isProd && !isEmailConfigured() ? { devResetUrl: resetUrl } : {}),
  };
}

async function issueSessionForUser(user, { ipAddress, userAgent }) {
  const serialized = serializeUser(user);
  const nonce = generateOpaqueToken(24);
  const refreshTtlMs = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
  const expiresAt = new Date(Date.now() + refreshTtlMs);

  const session = await authRepository.createSession({
    userId: user.id,
    tokenHash: sha256(nonce),
    userAgent,
    ipAddress,
    expiresAt,
  });

  const accessToken = signAccessToken({ userId: user.id, roles: serialized.roles });
  const refreshToken = signRefreshToken({
    userId: user.id,
    sessionId: session.id,
    nonce,
  });

  return {
    user: serialized,
    redirectTo: resolveRedirectPath(serialized.roles),
    accessToken,
    refreshToken,
  };
}

export const authService = {
  async register(payload, { ipAddress } = {}) {
    const existingEmail = await userRepository.findByEmail(payload.email);
    if (existingEmail) {
      throw new AppError('An account with this email already exists', 409, {
        code: 'EMAIL_ALREADY_EXISTS',
      });
    }

    const existingPhone = await userRepository.findByPhone(payload.phoneNo);
    if (existingPhone) {
      throw new AppError('An account with this phone number already exists', 409, {
        code: 'PHONE_ALREADY_EXISTS',
      });
    }

    const roleRecord = await userRepository.findRoleByName(payload.role);
    if (!roleRecord) {
      throw new AppError(`Configured role "${payload.role}" not found in database`, 500, {
        code: 'ROLE_CONFIG_MISSING',
      });
    }

    const passwordHash = await hashPassword(payload.password);
    const createdUser = await userRepository.createUserWithRoleAndProfile({
      userData: {
        firstName: payload.firstName,
        lastName: payload.lastName,
        email: payload.email,
        phoneNo: payload.phoneNo,
        passwordHash,
        gender: payload.gender || null,
        dob: payload.dob ? new Date(payload.dob) : null,
        city: payload.city || null,
        state: payload.state || null,
        status: 'Active',
        isVerified: false,
        termsAcceptedAt: new Date(),
      },
      roleId: roleRecord.id,
      roleName: payload.role,
      organizationName: payload.organizationName,
    });

    const rawToken = generateOpaqueToken(32);
    await authRepository.issueAuthToken({
      userId: createdUser.id,
      type: 'EMAIL_VERIFICATION',
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
    });

    const emailStatus = await sendVerificationEmail({ user: createdUser, rawToken });

    await recordAuditLog({
      actorId: createdUser.id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: createdUser.id,
      details: { role: payload.role, email: createdUser.email },
      ipAddress,
    });

    return {
      user: serializeUser(createdUser),
      requiresEmailVerification: true,
      ...emailStatus,
    };
  },

  async login({ email, password }, { ipAddress, userAgent } = {}) {
    const user = await userRepository.findByEmail(email);
    if (!user || user.deletedAt) {
      throw new AppError('Invalid email or password', 401, {
        code: 'INVALID_CREDENTIALS',
      });
    }

    const matches = await verifyPassword(password, user.passwordHash);
    if (!matches) {
      throw new AppError('Invalid email or password', 401, {
        code: 'INVALID_CREDENTIALS',
      });
    }

    if (user.status === 'Blocked') {
      throw new AppError('Your account has been blocked. Contact platform support.', 403, {
        code: 'ACCOUNT_BLOCKED',
      });
    }

    if (user.status === 'Inactive') {
      throw new AppError(
        'Your account is deactivated. Contact an administrator to reactivate your account.',
        403,
        { code: 'ACCOUNT_INACTIVE' }
      );
    }

    if (!user.isVerified) {
      throw new AppError('Please verify your email address before signing in.', 403, {
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    const sessionResult = await issueSessionForUser(user, { ipAddress, userAgent });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_LOGGED_IN',
      entityType: 'User',
      entityId: user.id,
      details: { roles: sessionResult.user.roles },
      ipAddress,
    });

    return sessionResult;
  },

  async refreshSession(rawRefreshToken) {
    if (!rawRefreshToken) {
      throw new AppError('Refresh token missing', 401, { code: 'REFRESH_TOKEN_MISSING' });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(rawRefreshToken);
    } catch {
      throw new AppError('Session expired. Please sign in again.', 401, {
        code: 'INVALID_REFRESH_TOKEN',
      });
    }

    if (decoded?.type !== 'refresh' || !decoded?.sid || !decoded?.sub || !decoded?.nonce) {
      throw new AppError('Invalid refresh session', 401, { code: 'INVALID_REFRESH_TOKEN' });
    }

    const session = await authRepository.findSessionById(decoded.sid);
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new AppError('Session expired or revoked. Please sign in again.', 401, {
        code: 'SESSION_REVOKED',
      });
    }

    if (session.tokenHash !== sha256(decoded.nonce)) {
      // Refresh token reuse indicates theft: revoke all active sessions for safety
      await authRepository.revokeAllUserSessions(decoded.sub);
      throw new AppError('Session invalidated for security. Please sign in again.', 401, {
        code: 'SESSION_COMPROMISED',
      });
    }

    const user = await userRepository.findByIdWithProfiles(decoded.sub);
    if (!user || user.status !== 'Active') {
      await authRepository.revokeSession(session.id);
      throw new AppError('Account unavailable for session refresh', 403, {
        code: 'ACCOUNT_UNAVAILABLE',
      });
    }

    const newNonce = generateOpaqueToken(24);
    const refreshTtlMs = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
    await authRepository.rotateSessionToken(
      session.id,
      sha256(newNonce),
      new Date(Date.now() + refreshTtlMs)
    );

    const serialized = serializeUser(user);
    return {
      user: serialized,
      accessToken: signAccessToken({ userId: user.id, roles: serialized.roles }),
      refreshToken: signRefreshToken({
        userId: user.id,
        sessionId: session.id,
        nonce: newNonce,
      }),
    };
  },

  async logout(rawRefreshToken, { actorId = null, ipAddress } = {}) {
    let resolvedActorId = actorId;
    if (rawRefreshToken) {
      try {
        const decoded = verifyRefreshToken(rawRefreshToken);
        if (decoded?.sid) {
          await authRepository.revokeSession(decoded.sid);
        }
        if (!resolvedActorId && decoded?.sub) {
          resolvedActorId = decoded.sub;
        }
      } catch {
        // Ignore expired/malformed token on logout; cookies still get cleared
      }
    }

    if (resolvedActorId) {
      await recordAuditLog({
        actorId: resolvedActorId,
        action: 'USER_LOGGED_OUT',
        entityType: 'User',
        entityId: resolvedActorId,
        ipAddress,
      });
    }
  },

  async verifyEmail({ token }, { ipAddress } = {}) {
    const tokenHash = sha256(token);
    const record = await authRepository.findValidAuthToken({
      tokenHash,
      type: 'EMAIL_VERIFICATION',
    });

    if (!record) {
      throw new AppError('Verification link is invalid or has expired', 400, {
        code: 'INVALID_OR_EXPIRED_TOKEN',
      });
    }

    const now = new Date();
    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.authToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      });

      return tx.user.update({
        where: { id: record.userId },
        data: {
          isVerified: true,
          emailVerifiedAt: now,
        },
        include: userRepository.USER_WITH_PROFILES_INCLUDE,
      });
    });

    await recordAuditLog({
      actorId: updatedUser.id,
      action: 'EMAIL_VERIFIED',
      entityType: 'User',
      entityId: updatedUser.id,
      ipAddress,
    });

    return serializeUser(updatedUser);
  },

  async resendVerification({ email }) {
    const user = await userRepository.findByEmail(email);
    if (!user || user.deletedAt) {
      // Do not leak email enumeration state
      return { delivered: false };
    }
    if (user.isVerified) {
      return { alreadyVerified: true };
    }

    const rawToken = generateOpaqueToken(32);
    await authRepository.issueAuthToken({
      userId: user.id,
      type: 'EMAIL_VERIFICATION',
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
    });

    return sendVerificationEmail({ user, rawToken });
  },

  async forgotPassword({ email }, { ipAddress } = {}) {
    const user = await userRepository.findByEmail(email);
    if (!user || user.deletedAt || user.status === 'Blocked') {
      return { delivered: false };
    }

    const rawToken = generateOpaqueToken(32);
    await authRepository.issueAuthToken({
      userId: user.id,
      type: 'PASSWORD_RESET',
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    });

    const mailStatus = await sendPasswordResetEmail({ user, rawToken });

    await recordAuditLog({
      actorId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    });

    return mailStatus;
  },

  async resetPassword({ token, password }, { ipAddress } = {}) {
    const tokenRecord = await authRepository.findValidAuthToken({
      tokenHash: sha256(token),
      type: 'PASSWORD_RESET',
    });

    if (!tokenRecord) {
      throw new AppError('Password reset token is invalid or has expired', 400, {
        code: 'INVALID_OR_EXPIRED_TOKEN',
      });
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.authToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      });

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash },
      });

      await tx.authSession.updateMany({
        where: { userId: tokenRecord.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    await recordAuditLog({
      actorId: tokenRecord.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: tokenRecord.userId,
      ipAddress,
    });
  },

  async changePassword(userId, { currentPassword, newPassword }, { ipAddress } = {}) {
    const user = await userRepository.findByIdWithProfiles(userId);
    if (!user) {
      throw new AppError('Account not found', 404, { code: 'USER_NOT_FOUND' });
    }

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect', 400, {
        code: 'INCORRECT_PASSWORD',
      });
    }

    if (currentPassword === newPassword) {
      throw new AppError('New password must differ from current password', 400, {
        code: 'PASSWORD_REUSE',
      });
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await authRepository.revokeAllUserSessions(user.id);

    await recordAuditLog({
      actorId: user.id,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    });
  },

  async deactivateAccount(userId, { password, reason }, { ipAddress } = {}) {
    const user = await userRepository.findByIdWithProfiles(userId);
    if (!user) {
      throw new AppError('Account not found', 404, { code: 'USER_NOT_FOUND' });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Incorrect password', 400, { code: 'INCORRECT_PASSWORD' });
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          status: 'Inactive',
          deactivatedAt: now,
        },
      });
      await tx.authSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'ACCOUNT_DEACTIVATED',
      entityType: 'User',
      entityId: user.id,
      details: { reason: reason || null },
      ipAddress,
    });
  },
};
