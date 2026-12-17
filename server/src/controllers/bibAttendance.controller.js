import { bibAttendanceService } from '../services/bibAttendance.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const bibAttendanceController = {
  async getWorkspace(req, res, next) {
    try {
      const data = await bibAttendanceService.getEventBibAndAttendanceWorkspace(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.query
      );
      return sendSuccess(res, { message: 'BIB & attendance workspace loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async updateBibConfig(req, res, next) {
    try {
      const bibConfig = await bibAttendanceService.updateBibConfig(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'BIB & checkpoint configuration saved', data: { bibConfig } });
    } catch (err) {
      return next(err);
    }
  },

  async assignSingleBib(req, res, next) {
    try {
      const result = await bibAttendanceService.assignSingleBib(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: result.unchanged
          ? `BIB ${result.bibNumber} is already assigned`
          : `BIB ${result.bibNumber} assigned (${result.allocationMode})`,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async bulkAllocateBibs(req, res, next) {
    try {
      const result = await bibAttendanceService.bulkAllocateBibs(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Allocated ${result.allocatedCount} BIB numbers`,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async checkInByQr(req, res, next) {
    try {
      const result = await bibAttendanceService.checkInByQrToken(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') }
      );
      return sendSuccess(res, {
        message: result.isOverride
          ? `Duplicate check-in override recorded for ${result.registration.participantName}`
          : `Verified check-in recorded for ${result.registration.participantName}`,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async manualCorrectAttendance(req, res, next) {
    try {
      const result = await bibAttendanceService.manualCorrectAttendance(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') }
      );
      return sendSuccess(res, {
        message: `Attendance updated to ${result.registration.attendanceStatus}`,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async reissueQrPass(req, res, next) {
    try {
      const result = await bibAttendanceService.regenerateQrToken(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.regId,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'QR pass token rotated & reissued',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async exportBibCsv(req, res, next) {
    try {
      const csv = await bibAttendanceService.exportBibCsv(
        req.user.id,
        req.user.roles,
        req.params.id
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="event-${req.params.id}-bibs.csv"`);
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  },

  async exportAttendanceCsv(req, res, next) {
    try {
      const csv = await bibAttendanceService.exportAttendanceCsv(
        req.user.id,
        req.user.roles,
        req.params.id
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="event-${req.params.id}-attendance.csv"`
      );
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  },
};
