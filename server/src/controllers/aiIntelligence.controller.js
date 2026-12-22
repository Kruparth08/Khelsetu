import { aiIntelligenceService } from '../services/aiIntelligence.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const aiIntelligenceController = {
  async previewEventPlanner(req, res, next) {
    try {
      const data = await aiIntelligenceService.generateEventPlannerPreview(
        req.user.id,
        req.user.roles,
        req.body
      );
      return sendSuccess(res, { message: 'AI event planner draft generated', data });
    } catch (err) {
      return next(err);
    }
  },

  async applyPlannerChecklist(req, res, next) {
    try {
      const data = await aiIntelligenceService.applyPlannerChecklist(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body.items,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: 'Checklist items saved to event operations',
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async getBudgetAssistant(req, res, next) {
    try {
      const data = await aiIntelligenceService.getBudgetAssistantInsights(
        req.user.id,
        req.user.roles,
        req.params.id
      );
      return sendSuccess(res, { message: 'AI budget assistant insights loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async getRecommendations(req, res, next) {
    try {
      const data = await aiIntelligenceService.getEventRecommendations(req.user, req.query);
      return sendSuccess(res, { message: 'Event recommendations loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async getRiskAlerts(req, res, next) {
    try {
      const eventId = req.params.id || req.query.eventId;
      const data = await aiIntelligenceService.getRiskAlerts(req.user.id, req.user.roles, {
        eventId,
      });
      return sendSuccess(res, { message: 'Risk alerts evaluated', data });
    } catch (err) {
      return next(err);
    }
  },

  async generateReportSummary(req, res, next) {
    try {
      const data = await aiIntelligenceService.generateAiReportSummary(
        req.user.id,
        req.user.roles,
        req.body
      );
      return sendSuccess(res, { message: 'AI executive report generated', data });
    } catch (err) {
      return next(err);
    }
  },

  async askContextAssistant(req, res, next) {
    try {
      const data = await aiIntelligenceService.askContextAssistant(req.user, req.body);
      return sendSuccess(res, { message: 'Context assistant response ready', data });
    } catch (err) {
      return next(err);
    }
  },

  async findConsentedPhotos(req, res, next) {
    try {
      const data = await aiIntelligenceService.findConsentedPhotos(req.query);
      return sendSuccess(res, { message: 'Consent-verified gallery search completed', data });
    } catch (err) {
      return next(err);
    }
  },
};
