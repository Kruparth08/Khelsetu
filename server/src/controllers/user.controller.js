import { userService } from '../services/user.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const userController = {
  async getMyProfile(req, res, next) {
    try {
      const user = await userService.getProfile(req.user.id);
      return sendSuccess(res, {
        message: 'Profile fetched successfully',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateMyProfile(req, res, next) {
    try {
      const user = await userService.updateProfile(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, {
        message: 'Profile updated successfully',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async uploadProfilePhoto(req, res, next) {
    try {
      const user = await userService.updateProfilePhoto(req.user.id, req.file, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, {
        message: 'Profile photo updated successfully',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminListUsers(req, res, next) {
    try {
      const { users, meta } = await userService.adminListUsers(req.query);
      return sendSuccess(res, {
        message: 'Users fetched successfully',
        data: { users },
        meta,
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminGetUser(req, res, next) {
    try {
      const user = await userService.adminGetUser(req.params.id);
      return sendSuccess(res, {
        message: 'User fetched successfully',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminUpdateStatus(req, res, next) {
    try {
      const user = await userService.adminUpdateUserStatus(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'User status updated successfully',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminUpdateRoles(req, res, next) {
    try {
      const user = await userService.adminUpdateUserRoles(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'User roles updated successfully',
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminListAuditLogs(req, res, next) {
    try {
      const { logs, meta } = await userService.adminListAuditLogs(req.query);
      return sendSuccess(res, {
        message: 'Audit logs fetched successfully',
        data: { logs },
        meta,
      });
    } catch (err) {
      return next(err);
    }
  },
};
