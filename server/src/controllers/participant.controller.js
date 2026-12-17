import { participantService } from '../services/participant.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const participantController = {
  async getProfile(req, res, next) {
    try {
      const data = await participantService.getProfile(req.user.id);
      return sendSuccess(res, { message: 'Participant profile fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const data = await participantService.updateProfile(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Participant profile updated', data });
    } catch (err) {
      return next(err);
    }
  },

  async uploadIdDocument(req, res, next) {
    try {
      const data = await participantService.uploadIdDocument(req.user.id, req.file, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Verification document uploaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      const data = await participantService.getDashboardOverview(req.user.id);
      return sendSuccess(res, { message: 'Participant overview loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async registerForEvent(req, res, next) {
    try {
      const data = await participantService.registerForEvent(
        req.user.id,
        req.params.eventId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, {
        message: data.requiresPayment
          ? 'Registration initiated. Complete payment verification to confirm.'
          : 'Event registration confirmed!',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async verifyPayment(req, res, next) {
    try {
      const registration = await participantService.verifyPaymentAndConfirm(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'Payment verified and registration confirmed!',
        data: { registration },
      });
    } catch (err) {
      return next(err);
    }
  },

  async failPayment(req, res, next) {
    try {
      const registration = await participantService.failPayment(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'Payment failure recorded. You can retry with a fresh order.',
        data: { registration },
      });
    } catch (err) {
      return next(err);
    }
  },

  async retryPayment(req, res, next) {
    try {
      const data = await participantService.retryPayment(req.user.id, req.params.id, {
        ipAddress: req.ip,
      });
      return sendCreated(res, {
        message: 'New payment order created for retry.',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async getReceipt(req, res, next) {
    try {
      const receipt = await participantService.getVerifiedReceipt(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Verified receipt fetched', data: { receipt } });
    } catch (err) {
      return next(err);
    }
  },

  async getRegistrationDetails(req, res, next) {
    try {
      const registration = await participantService.getRegistrationDetails(
        req.user.id,
        req.params.id
      );
      return sendSuccess(res, { message: 'Registration details fetched', data: { registration } });
    } catch (err) {
      return next(err);
    }
  },

  async cancelRegistration(req, res, next) {
    try {
      const registration = await participantService.cancelRegistration(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Registration cancelled', data: { registration } });
    } catch (err) {
      return next(err);
    }
  },

  async submitRefund(req, res, next) {
    try {
      const refund = await participantService.submitRefundRequest(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Refund request submitted', data: { refund } });
    } catch (err) {
      return next(err);
    }
  },

  async submitFeedback(req, res, next) {
    try {
      const feedback = await participantService.submitFeedback(
        req.user.id,
        req.params.eventId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, {
        message: 'Thank you! Your feedback was submitted for review.',
        data: { feedback },
      });
    } catch (err) {
      return next(err);
    }
  },

  async uploadRegistrationDoc(req, res, next) {
    try {
      const asset = await participantService.uploadRegistrationDoc(req.user.id, req.file);
      return sendCreated(res, { message: 'Document uploaded', data: asset });
    } catch (err) {
      return next(err);
    }
  },

  async listTeams(req, res, next) {
    try {
      const data = await participantService.listTeamsAndInvitations(req.user.id);
      return sendSuccess(res, { message: 'Teams and invitations fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async createTeam(req, res, next) {
    try {
      const team = await participantService.createTeam(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Team created successfully', data: { team } });
    } catch (err) {
      return next(err);
    }
  },

  async inviteMember(req, res, next) {
    try {
      const invitation = await participantService.inviteTeamMember(
        req.user.id,
        req.params.teamId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Team invitation sent', data: { invitation } });
    } catch (err) {
      return next(err);
    }
  },

  async respondInvitation(req, res, next) {
    try {
      const result = await participantService.respondToInvitation(
        req.user.id,
        req.params.invitationId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: `Invitation ${req.body.decision.toLowerCase()}`, data: result });
    } catch (err) {
      return next(err);
    }
  },
};
