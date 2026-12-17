import crypto from 'node:crypto';
import env from '../config/env.js';
import { generateOpaqueToken, sha256, toIdString } from './crypto.js';

function getQrSigningSecret() {
  return process.env.QR_SIGNING_SECRET || env.JWT_SECRET;
}

/**
 * Generates a fresh non-guessable QR secret hash and non-sensitive display preview.
 */
export function makeQrTokenBundle(registrationCode) {
  const rawToken = generateOpaqueToken(24);
  const preview = `KS-QR-${registrationCode}-${rawToken.slice(0, 6).toUpperCase()}`;
  return {
    qrTokenHash: sha256(rawToken),
    qrTokenPreview: preview,
  };
}

/**
 * Derives an opaque, PII-free HMAC-SHA256 signed QR verification token for Confirmed passes.
 * Rotating qrTokenHash in DB immediately invalidates prior tokens.
 */
export function buildSignedQrPassToken({ registrationId, eventId, qrTokenHash }) {
  if (!registrationId || !eventId || !qrTokenHash) return null;
  const regStr = toIdString(registrationId);
  const eventStr = toIdString(eventId);
  const message = `${regStr}:${eventStr}:${qrTokenHash}`;
  const sigHex = crypto
    .createHmac('sha256', getQrSigningSecret())
    .update(message)
    .digest('hex')
    .slice(0, 32);
  return `KSQR.${regStr}.${sigHex}`;
}

/**
 * Parses a QR verification token (`KSQR.<registrationId>.<32-hex-hmac>`).
 */
export function parseSignedQrPassToken(rawValue) {
  const trimmed = String(rawValue || '').trim();
  const match = /^KSQR\.(\d+)\.([a-f0-9]{32})$/i.exec(trimmed);
  if (!match) return null;
  return {
    registrationId: match[1],
    sigHex: match[2].toLowerCase(),
  };
}

/**
 * Timing-safe server verification of a QR verification token against DB Registration fields.
 */
export function verifySignedQrPassToken(rawValue, registration) {
  const parsed = parseSignedQrPassToken(rawValue);
  if (!parsed || !registration || !registration.qrTokenHash) return false;
  if (toIdString(registration.id) !== parsed.registrationId) return false;

  const expectedToken = buildSignedQrPassToken({
    registrationId: registration.id,
    eventId: registration.eventId,
    qrTokenHash: registration.qrTokenHash,
  });
  const expectedParsed = parseSignedQrPassToken(expectedToken);
  if (!expectedParsed) return false;

  const actualBuf = Buffer.from(parsed.sigHex, 'hex');
  const expectedBuf = Buffer.from(expectedParsed.sigHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
