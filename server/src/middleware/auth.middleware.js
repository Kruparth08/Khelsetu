import env from '../config/env.js';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';

function extractAccessToken(req) {
  if (req.cookies?.[env.COOKIE_NAME]) {
    return req.cookies[env.COOKIE_NAME];
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Verifies JWT access token from HttpOnly cookie (or Bearer header) and loads active user + roles.
 */
export async function authenticate(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      throw new AppError('Authentication required', 401, { code: 'UNAUTHORIZED' });
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw new AppError('Access token expired', 401, { code: 'TOKEN_EXPIRED' });
      }
      throw new AppError('Invalid authentication token', 401, { code: 'INVALID_TOKEN' });
    }

    if (payload?.type !== 'access' || !payload?.sub) {
      throw new AppError('Invalid authentication token', 401, { code: 'INVALID_TOKEN' });
    }

    const user = await prisma.user.findUnique({
      where: { id: BigInt(payload.sub) },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });

    if (!user || user.deletedAt) {
      throw new AppError('Account no longer exists', 401, { code: 'UNAUTHORIZED' });
    }

    if (user.status === 'Blocked') {
      throw new AppError('Your account has been blocked by an administrator', 403, {
        code: 'ACCOUNT_BLOCKED',
      });
    }

    if (user.status !== 'Active') {
      throw new AppError('Your account is currently deactivated', 403, {
        code: 'ACCOUNT_INACTIVE',
      });
    }

    req.user = {
      id: user.id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      isVerified: user.isVerified,
      roles: user.userRoles.map((ur) => ur.role.name),
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Populates req.user when a valid access cookie/bearer token is present; otherwise continues as Visitor.
 */
export async function optionalAuthenticate(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    const payload = verifyAccessToken(token);
    if (payload?.type !== 'access' || !payload?.sub) {
      req.user = null;
      return next();
    }
    const user = await prisma.user.findUnique({
      where: { id: BigInt(payload.sub) },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user || user.deletedAt || user.status !== 'Active') {
      req.user = null;
      return next();
    }
    req.user = {
      id: user.id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      isVerified: user.isVerified,
      roles: user.userRoles.map((ur) => ur.role.name),
    };
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

export function requireVerified(req, _res, next) {
  if (!req.user?.isVerified) {
    return next(
      new AppError('Please verify your email address before performing this action', 403, {
        code: 'EMAIL_NOT_VERIFIED',
      })
    );
  }
  return next();
}

/**
 * Enforces role-based access control across backend API routes.
 */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, { code: 'UNAUTHORIZED' }));
    }
    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      return next(
        new AppError('You do not have permission to access this resource', 403, {
          code: 'FORBIDDEN',
        })
      );
    }
    return next();
  };
}
