import { Router } from 'express';
import { aiIntelligenceController } from '../controllers/aiIntelligence.controller.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.js';
import {
  aiReportSummaryBodySchema,
  applyPlannerChecklistSchema,
  contextAssistantBodySchema,
  eventPlannerPreviewSchema,
  photoFinderQuerySchema,
  recommendationsQuerySchema,
  riskAlertsQuerySchema,
} from '../validators/aiIntelligence.validator.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';

const router = Router();

// Public / Visitor / Participant consent & permission-aware endpoints
router.get(
  '/recommendations',
  optionalAuthenticate,
  validate({ query: recommendationsQuerySchema }),
  aiIntelligenceController.getRecommendations
);
router.get(
  '/photo-finder',
  optionalAuthenticate,
  validate({ query: photoFinderQuerySchema }),
  aiIntelligenceController.findConsentedPhotos
);
router.post(
  '/assistant',
  optionalAuthenticate,
  validate({ body: contextAssistantBodySchema }),
  aiIntelligenceController.askContextAssistant
);

// Organizer & Admin AI Operations Intelligence endpoints
router.post(
  '/event-planner/preview',
  authenticate,
  authorize('Organizer', 'Admin'),
  validate({ body: eventPlannerPreviewSchema }),
  aiIntelligenceController.previewEventPlanner
);
router.post(
  '/events/:id/planner/apply',
  authenticate,
  authorize('Organizer', 'Admin'),
  validate({ params: positiveIntParamSchema, body: applyPlannerChecklistSchema }),
  aiIntelligenceController.applyPlannerChecklist
);
router.get(
  '/events/:id/budget-assistant',
  authenticate,
  authorize('Organizer', 'Admin'),
  validate({ params: positiveIntParamSchema }),
  aiIntelligenceController.getBudgetAssistant
);
router.get(
  '/risk-alerts',
  authenticate,
  authorize('Organizer', 'Admin'),
  validate({ query: riskAlertsQuerySchema }),
  aiIntelligenceController.getRiskAlerts
);
router.get(
  '/events/:id/risk-alerts',
  authenticate,
  authorize('Organizer', 'Admin'),
  validate({ params: positiveIntParamSchema }),
  aiIntelligenceController.getRiskAlerts
);
router.post(
  '/report-summary',
  authenticate,
  authorize('Organizer', 'Admin'),
  validate({ body: aiReportSummaryBodySchema }),
  aiIntelligenceController.generateReportSummary
);

export default router;
