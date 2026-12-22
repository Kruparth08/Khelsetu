import { organizerService } from '../services/organizer.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const organizerController = {
  async getProfile(req, res, next) {
    try {
      const data = await organizerService.getProfile(req.user.id);
      return sendSuccess(res, { message: 'Organizer profile fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const data = await organizerService.updateProfile(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Organizer profile updated', data });
    } catch (err) {
      return next(err);
    }
  },

  async uploadLogo(req, res, next) {
    try {
      const data = await organizerService.uploadLogo(req.user.id, req.file, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Organization logo uploaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async uploadVerificationDoc(req, res, next) {
    try {
      const data = await organizerService.uploadVerificationDoc(req.user.id, req.file, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Verification document uploaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      const data = await organizerService.getDashboardOverview(req.user.id);
      return sendSuccess(res, { message: 'Organizer overview fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async getWizardRefData(_req, res, next) {
    try {
      const data = await organizerService.getWizardReferenceData();
      return sendSuccess(res, { message: 'Wizard reference data fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async listEvents(req, res, next) {
    try {
      const events = await organizerService.listMyEvents(req.user.id, req.query);
      return sendSuccess(res, { message: 'Organizer events fetched', data: { events } });
    } catch (err) {
      return next(err);
    }
  },

  async createDraftEvent(req, res, next) {
    try {
      const event = await organizerService.saveEventDraft(req.user.id, null, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Event draft created', data: { event } });
    } catch (err) {
      return next(err);
    }
  },

  async updateDraftEvent(req, res, next) {
    try {
      const event = await organizerService.saveEventDraft(req.user.id, req.params.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Event draft saved', data: { event } });
    } catch (err) {
      return next(err);
    }
  },

  async deleteDraftEvent(req, res, next) {
    try {
      const result = await organizerService.deleteDraftEvent(req.user.id, req.params.id, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Draft event deleted successfully', data: result });
    } catch (err) {
      return next(err);
    }
  },

  async submitForApproval(req, res, next) {
    try {
      const event = await organizerService.submitForApproval(req.user.id, req.params.id, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, {
        message: 'Event submitted for Admin approval.',
        data: { event },
      });
    } catch (err) {
      return next(err);
    }
  },

  async getEventWorkspace(req, res, next) {
    try {
      const data = await organizerService.getEventWorkspace(req.user.id, req.params.id, req.query);
      return sendSuccess(res, { message: 'Event workspace loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async updateManagedEvent(req, res, next) {
    try {
      const data = await organizerService.updateManagedEvent(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: data.reapprovalTriggered
          ? 'Critical changes saved. Event submitted for Admin re-approval.'
          : 'Event details updated successfully.',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async addSchedule(req, res, next) {
    try {
      const schedule = await organizerService.addScheduleSession(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Schedule session added', data: { schedule } });
    } catch (err) {
      return next(err);
    }
  },

  async assignVolunteer(req, res, next) {
    try {
      const assignment = await organizerService.assignVolunteer(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Volunteer assigned to event', data: { assignment } });
    } catch (err) {
      return next(err);
    }
  },

  async updateVolunteerAssignment(req, res, next) {
    try {
      const assignment = await organizerService.updateVolunteerAssignment(
        req.user.id,
        req.params.id,
        req.params.assignmentId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Volunteer assignment updated', data: { assignment } });
    } catch (err) {
      return next(err);
    }
  },

  async sendAnnouncement(req, res, next) {
    try {
      const announcement = await organizerService.createAnnouncement(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Event announcement sent', data: { announcement } });
    } catch (err) {
      return next(err);
    }
  },

  async decideRefund(req, res, next) {
    try {
      const refund = await organizerService.decideRefundRequest(
        req.user.id,
        req.params.id,
        req.params.refundId,
        req.body.status,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: `Refund request ${req.body.status.toLowerCase()}`, data: { refund } });
    } catch (err) {
      return next(err);
    }
  },

  async linkSponsor(req, res, next) {
    try {
      const link = await organizerService.linkSponsor(req.user.id, req.params.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Sponsor associated with event', data: { link } });
    } catch (err) {
      return next(err);
    }
  },

  async uploadEventImage(req, res, next) {
    try {
      const asset = await organizerService.uploadEventImage(req.user.id, req.file, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Event image uploaded', data: asset });
    } catch (err) {
      return next(err);
    }
  },

  async addRegistrationField(req, res, next) {
    try {
      const field = await organizerService.addRegistrationField(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Custom registration field saved', data: { field } });
    } catch (err) {
      return next(err);
    }
  },

  async removeRegistrationField(req, res, next) {
    try {
      await organizerService.removeRegistrationField(req.user.id, req.params.id, req.params.fieldId);
      return sendSuccess(res, { message: 'Registration field removed' });
    } catch (err) {
      return next(err);
    }
  },

  async promoteWaitlist(req, res, next) {
    try {
      const result = await organizerService.promoteWaitlistRegistration(
        req.user.id,
        req.params.id,
        req.params.regId,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Waitlisted participant promoted', data: result });
    } catch (err) {
      return next(err);
    }
  },
};
