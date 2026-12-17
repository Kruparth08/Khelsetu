import { operationsService } from '../services/operations.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const operationsController = {
  async getControlPanel(req, res, next) {
    try {
      const data = await operationsService.getControlPanel(
        req.user.id,
        req.user.roles,
        req.params.id
      );
      return sendSuccess(res, { message: 'Event operations control panel loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async createSession(req, res, next) {
    try {
      const session = await operationsService.createSession(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Schedule session created', data: { session } });
    } catch (err) {
      return next(err);
    }
  },

  async updateSession(req, res, next) {
    try {
      const session = await operationsService.updateSession(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.sessionId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Schedule session updated', data: { session } });
    } catch (err) {
      return next(err);
    }
  },

  async deleteSession(req, res, next) {
    try {
      const data = await operationsService.deleteSession(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.sessionId
      );
      return sendSuccess(res, { message: 'Schedule session removed', data });
    } catch (err) {
      return next(err);
    }
  },

  async publishSchedule(req, res, next) {
    try {
      const data = await operationsService.publishScheduleAndNotify(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'Schedule published & participants/volunteers notified',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async createRound(req, res, next) {
    try {
      const round = await operationsService.createRound(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Tournament round created', data: { round } });
    } catch (err) {
      return next(err);
    }
  },

  async createMatch(req, res, next) {
    try {
      const match = await operationsService.createMatch(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Match fixture added', data: { match } });
    } catch (err) {
      return next(err);
    }
  },

  async generateFixtures(req, res, next) {
    try {
      const data = await operationsService.generateFixtures(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, {
        message: `Generated ${data.roundsCount} round(s) and ${data.matchesCount} fixture(s)`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateMatch(req, res, next) {
    try {
      const data = await operationsService.updateMatch(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.matchId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: data.advancedToNextMatchId
          ? 'Match updated & winner advanced to next round'
          : 'Match fixture updated',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async listVenues(_req, res, next) {
    try {
      const venues = await operationsService.listVenues();
      return sendSuccess(res, { message: 'Venues fetched', data: { venues } });
    } catch (err) {
      return next(err);
    }
  },

  async createVenue(req, res, next) {
    try {
      const venue = await operationsService.createVenue(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Venue created', data: { venue } });
    } catch (err) {
      return next(err);
    }
  },

  async updateVenue(req, res, next) {
    try {
      const venue = await operationsService.updateVenue(
        req.user.id,
        req.params.venueId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Venue updated', data: { venue } });
    } catch (err) {
      return next(err);
    }
  },

  async createChecklistItem(req, res, next) {
    try {
      const item = await operationsService.createChecklistItem(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body
      );
      return sendCreated(res, { message: 'Checklist item added', data: { item } });
    } catch (err) {
      return next(err);
    }
  },

  async updateChecklistItem(req, res, next) {
    try {
      const item = await operationsService.updateChecklistItem(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.itemId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Checklist item updated', data: { item } });
    } catch (err) {
      return next(err);
    }
  },

  async updateEmergencyContacts(req, res, next) {
    try {
      const data = await operationsService.updateEmergencyContacts(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body
      );
      return sendSuccess(res, { message: 'Emergency contacts saved', data });
    } catch (err) {
      return next(err);
    }
  },

  async reportIncident(req, res, next) {
    try {
      const incident = await operationsService.reportIncident(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Incident logged on control panel', data: { incident } });
    } catch (err) {
      return next(err);
    }
  },

  async updateIncident(req, res, next) {
    try {
      const incident = await operationsService.updateIncident(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.incidentId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Incident status updated', data: { incident } });
    } catch (err) {
      return next(err);
    }
  },
};
