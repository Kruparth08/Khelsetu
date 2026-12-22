import jwt from 'jsonwebtoken';
import env from '../config/env.js';

const UNIT_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function parseDurationMs(value, fallbackMs = 15 * 60 * 1000) {
  const match = String(value || '').trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = UNIT_MS[match[2].toLowerCase()];
  return amount * unit;
}

export function signAccessToken({ userId, roles }) {
  return jwt.sign(
    {
      sub: String(userId),
      roles,
      type: 'access',
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export function signRefreshToken({ userId, sessionId, nonce }) {
  return jwt.sign(
    {
      sub: String(userId),
      sid: String(sessionId),
      nonce,
      type: 'refresh',
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
  );
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

function buildCookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: Boolean(env.COOKIE_SECURE),
    sameSite: env.COOKIE_SAME_SITE || (env.COOKIE_SECURE ? 'none' : 'lax'),
    path: '/',
    ...(maxAgeMs ? { maxAge: maxAgeMs } : {}),
  };
}

export function setAuthCookies(res, { accessToken, refreshToken }) {
  res.cookie(
    env.COOKIE_NAME,
    accessToken,
    buildCookieOptions(parseDurationMs(env.JWT_EXPIRES_IN, 15 * 60 * 1000))
  );
  if (refreshToken) {
    res.cookie(
      env.REFRESH_COOKIE_NAME,
      refreshToken,
      buildCookieOptions(parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000))
    );
  }
}

export function clearAuthCookies(res) {
  const baseOpts = buildCookieOptions();
  res.clearCookie(env.COOKIE_NAME, baseOpts);
  res.clearCookie(env.REFRESH_COOKIE_NAME, baseOpts);
}
