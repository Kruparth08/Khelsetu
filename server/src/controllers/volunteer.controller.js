import { volunteerService } from '../services/volunteer.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const volunteerController = {
  async getOverview(req, res, next) {
    try {
      const data = await volunteerService.getOverviewBundle(req.user.id);
      return sendSuccess(res, { message: 'Volunteer workspace loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async getProfile(req, res, next) {
    try {
      const user = await volunteerService.getProfile(req.user.id);
      return sendSuccess(res, { message: 'Volunteer profile fetched', data: { user } });
    } catch (err) {
      return next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const user = await volunteerService.updateProfile(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Volunteer profile updated', data: { user } });
    } catch (err) {
      return next(err);
    }
  },

  async applyForEvent(req, res, next) {
    try {
      const assignment = await volunteerService.applyForEvent(
        req.user.id,
        req.params.eventId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, {
        message: 'Volunteer application submitted for organizer review',
        data: { assignment },
      });
    } catch (err) {
      return next(err);
    }
  },

  async respondToAssignment(req, res, next) {
    try {
      const assignment = await volunteerService.respondToAssignment(
        req.user.id,
        req.params.assignmentId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Assignment marked as ${assignment.status}`,
        data: { assignment },
      });
    } catch (err) {
      return next(err);
    }
  },

  async checkInOrOut(req, res, next) {
    try {
      const assignment = await volunteerService.checkInOrOut(
        req.user.id,
        req.params.assignmentId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message:
          req.body.action === 'checkin'
            ? 'Shift check-in recorded!'
            : 'Shift check-out recorded & shift completed!',
        data: { assignment },
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateTaskStatus(req, res, next) {
    try {
      const task = await volunteerService.updateMyTaskStatus(
        req.user.id,
        req.params.taskId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Task status updated to ${task.status}`,
        data: { task },
      });
    } catch (err) {
      return next(err);
    }
  },

  async submitFeedback(req, res, next) {
    try {
      const feedback = await volunteerService.submitFeedback(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, {
        message: 'Thank you! Volunteer event feedback submitted.',
        data: { feedback },
      });
    } catch (err) {
      return next(err);
    }
  },

  // Organizer-facing volunteer management controllers
  async browseDirectory(req, res, next) {
    try {
      const volunteers = await volunteerService.browseDirectory(req.query);
      return sendSuccess(res, { message: 'Volunteer directory loaded', data: { volunteers } });
    } catch (err) {
      return next(err);
    }
  },

  async getVolunteerHistory(req, res, next) {
    try {
      const history = await volunteerService.getVolunteerHistory(req.params.volunteerId);
      return sendSuccess(res, { message: 'Volunteer history loaded', data: history });
    } catch (err) {
      return next(err);
    }
  },

  async createTask(req, res, next) {
    try {
      const task = await volunteerService.createTask(
        req.user.id,
        req.params.id,
        req.params.assignmentId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Volunteer task assigned', data: { task } });
    } catch (err) {
      return next(err);
    }
  },

  async updateTask(req, res, next) {
    try {
      const task = await volunteerService.updateOrReassignTask(
        req.user.id,
        req.params.id,
        req.params.taskId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Volunteer task updated', data: { task } });
    } catch (err) {
      return next(err);
    }
  },
};
