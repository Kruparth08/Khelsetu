import fs from 'node:fs/promises';
import path from 'node:path';
import { isCloudinaryConfigured, uploadToCloudinary } from '../config/cloudinary.js';
import { userRepository } from '../repositories/user.repository.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { serializeAuditLog, serializeUser } from '../utils/crypto.js';

const LOCAL_AVATAR_DIR = path.resolve(process.cwd(), 'uploads', 'avatars');

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const userService = {
  async getProfile(userId) {
    const user = await userRepository.findByIdWithProfiles(userId);
    if (!user) {
      throw new AppError('User profile not found', 404, { code: 'USER_NOT_FOUND' });
    }
    return serializeUser(user);
  },

  async updateProfile(userId, payload, { ipAddress } = {}) {
    const current = await userRepository.findByIdWithProfiles(userId);
    if (!current) {
      throw new AppError('User profile not found', 404, { code: 'USER_NOT_FOUND' });
    }

    if (payload.phoneNo && payload.phoneNo !== current.phoneNo) {
      const existingPhone = await userRepository.findByPhone(payload.phoneNo);
      if (existingPhone && existingPhone.id !== current.id) {
        throw new AppError('Phone number is already linked to another account', 409, {
          code: 'PHONE_ALREADY_EXISTS',
        });
      }
    }

    const userFields = {};
    for (const key of [
      'firstName',
      'lastName',
      'phoneNo',
      'gender',
      'address',
      'city',
      'state',
      'country',
    ]) {
      if (payload[key] !== undefined) {
        userFields[key] = payload[key];
      }
    }
    if (payload.dob !== undefined) {
      userFields.dob = payload.dob ? new Date(payload.dob) : null;
    }

    const roleNames = current.userRoles.map((ur) => ur.role.name);

    const updated = await userRepository.updateUserAndProfiles(userId, {
      userFields,
      organizerProfile: roleNames.includes('Organizer') ? payload.organizerProfile : undefined,
      participantProfile: roleNames.includes('Participant')
        ? payload.participantProfile
        : undefined,
      volunteerProfile: roleNames.includes('Volunteer') ? payload.volunteerProfile : undefined,
    });

    await recordAuditLog({
      actorId: current.id,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: current.id,
      details: { updatedFields: Object.keys(payload) },
      ipAddress,
    });

    return serializeUser(updated);
  },

  async updateProfilePhoto(userId, file, { ipAddress } = {}) {
    if (!file) {
      throw new AppError('Please attach an image file (JPEG, PNG, or WebP)', 400, {
        code: 'FILE_REQUIRED',
      });
    }

    let photoUrl;
    if (isCloudinaryConfigured()) {
      const uploaded = await uploadToCloudinary(file.buffer, {
        folder: 'khelsetu/avatars',
        resourceType: 'image',
      });
      photoUrl = uploaded.secure_url;
    } else {
      await fs.mkdir(LOCAL_AVATAR_DIR, { recursive: true });
      const ext = MIME_TO_EXT[file.mimetype] || 'png';
      const filename = `user_${userId}_${Date.now()}.${ext}`;
      await fs.writeFile(path.join(LOCAL_AVATAR_DIR, filename), file.buffer);
      photoUrl = `/uploads/avatars/${filename}`;
    }

    const updated = await userRepository.updateUserAndProfiles(userId, {
      userFields: { profilePhoto: photoUrl },
    });

    await recordAuditLog({
      actorId: userId,
      action: 'PROFILE_PHOTO_UPDATED',
      entityType: 'User',
      entityId: userId,
      details: { storage: isCloudinaryConfigured() ? 'cloudinary' : 'local' },
      ipAddress,
    });

    return serializeUser(updated);
  },

  async adminListUsers(query) {
    const { items, total } = await userRepository.listUsers(query);
    return {
      users: items.map(serializeUser),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async adminGetUser(targetUserId) {
    const user = await userRepository.findByIdWithProfiles(targetUserId);
    if (!user) {
      throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
    }
    return serializeUser(user);
  },

  async adminUpdateUserStatus(actorId, targetUserId, { status, reason }, { ipAddress } = {}) {
    if (String(actorId) === String(targetUserId) && status !== 'Active') {
      throw new AppError('Administrators cannot block or deactivate their own active session here', 400, {
        code: 'SELF_STATUS_CHANGE_FORBIDDEN',
      });
    }

    const existing = await userRepository.findByIdWithProfiles(targetUserId);
    if (!existing) {
      throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
    }

    const updated = await userRepository.updateUserStatus(targetUserId, status);

    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_USER_STATUS',
      entityType: 'User',
      entityId: targetUserId,
      details: { previousStatus: existing.status, newStatus: status, reason: reason || null },
      ipAddress,
    });

    return serializeUser(updated);
  },

  async adminUpdateUserRoles(actorId, targetUserId, { roles }, { ipAddress } = {}) {
    const existing = await userRepository.findByIdWithProfiles(targetUserId);
    if (!existing) {
      throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
    }

    if (String(actorId) === String(targetUserId) && !roles.includes('Admin')) {
      throw new AppError('Administrators cannot remove their own Admin role', 400, {
        code: 'SELF_ROLE_REMOVAL_FORBIDDEN',
      });
    }

    const updated = await userRepository.replaceUserRoles(targetUserId, roles);

    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_USER_ROLES',
      entityType: 'User',
      entityId: targetUserId,
      details: {
        previousRoles: existing.userRoles.map((ur) => ur.role.name),
        newRoles: roles,
      },
      ipAddress,
    });

    return serializeUser(updated);
  },

  async adminListAuditLogs(query) {
    const { items, total } = await userRepository.listAuditLogs(query);
    return {
      logs: items.map(serializeAuditLog),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },
};
