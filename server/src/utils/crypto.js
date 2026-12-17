import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plainText) {
  return bcrypt.hash(plainText, BCRYPT_ROUNDS);
}

export async function verifyPassword(plainText, passwordHash) {
  if (!plainText || !passwordHash) return false;
  return bcrypt.compare(plainText, passwordHash);
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function toIdString(value) {
  if (value === null || value === undefined) return null;
  return typeof value === 'bigint' ? value.toString() : String(value);
}

function serializeSubProfile(profile, fields) {
  if (!profile) return null;
  const serialized = {
    id: toIdString(profile.id),
    userId: toIdString(profile.userId),
  };
  for (const field of fields) {
    serialized[field] = profile[field] ?? null;
  }
  serialized.createdAt = profile.createdAt;
  serialized.updatedAt = profile.updatedAt;
  return serialized;
}

/**
 * Converts a Prisma User record (with roles and optional profiles) into a safe JSON payload.
 */
export function serializeUser(user) {
  if (!user) return null;

  const roles = Array.isArray(user.userRoles)
    ? user.userRoles.map((ur) => ur.role?.name).filter(Boolean)
    : Array.isArray(user.roles)
      ? user.roles
      : [];

  return {
    id: toIdString(user.id),
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: `${user.firstName} ${user.lastName}`.trim(),
    email: user.email,
    phoneNo: user.phoneNo ?? null,
    gender: user.gender ?? null,
    dob: user.dob ? new Date(user.dob).toISOString().slice(0, 10) : null,
    address: user.address ?? null,
    city: user.city ?? null,
    state: user.state ?? null,
    country: user.country ?? 'India',
    profilePhoto: user.profilePhoto ?? null,
    status: user.status,
    isVerified: Boolean(user.isVerified),
    emailVerifiedAt: user.emailVerifiedAt ?? null,
    termsAcceptedAt: user.termsAcceptedAt ?? null,
    deactivatedAt: user.deactivatedAt ?? null,
    roles,
    organizerProfile: serializeSubProfile(user.organizerProfile, [
      'organizationName',
      'organizationType',
      'contactEmail',
      'contactPhone',
      'website',
      'description',
      'isApproved',
    ]),
    participantProfile: serializeSubProfile(user.participantProfile, [
      'emergencyContactName',
      'emergencyContactPhone',
      'bloodGroup',
      'medicalNotes',
    ]),
    volunteerProfile: serializeSubProfile(user.volunteerProfile, [
      'skills',
      'experienceSummary',
      'preferredSports',
      'availability',
      'preferredShifts',
      'preferredRole',
      'tshirtSize',
      'emergencyContactName',
      'emergencyContactPhone',
      'bio',
    ]),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function serializeAuditLog(entry) {
  if (!entry) return null;
  return {
    id: toIdString(entry.id),
    actorId: toIdString(entry.actorId),
    actor: entry.actor
      ? {
          id: toIdString(entry.actor.id),
          fullName: `${entry.actor.firstName} ${entry.actor.lastName}`.trim(),
          email: entry.actor.email,
        }
      : null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    details: entry.details ?? null,
    ipAddress: entry.ipAddress ?? null,
    createdAt: entry.createdAt,
  };
}
