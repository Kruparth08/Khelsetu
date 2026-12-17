import { Router } from 'express';
import { z } from 'zod';
import { operationsController } from '../controllers/operations.controller.js';
import validate from '../middleware/validate.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import {
  autoGenerateBracketSchema,
  checklistItemBodySchema,
  checklistToggleBodySchema,
  emergencyContactsBodySchema,
  incidentReportBodySchema,
  incidentUpdateBodySchema,
  schedulePublishNotifySchema,
  scheduleSessionBodySchema,
  tournamentMatchBodySchema,
  tournamentMatchUpdateSchema,
  tournamentRoundBodySchema,
  venueBodySchema,
} from '../validators/operations.validator.js';

const sessionParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  sessionId: z.coerce.number().int().positive(),
});

const matchParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

const venueParamSchema = z.object({
  venueId: z.coerce.number().int().positive(),
});

const itemParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  itemId: z.coerce.number().int().positive(),
});

const incidentParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  incidentId: z.coerce.number().int().positive(),
});

/**
 * Shared Phase 10 sub-router for Organizer (event owner) & Admin operational controls.
 */
export function createOperationsRouter() {
  const router = Router();

  // 10.5 Control Panel
  router.get(
    '/events/:id/control-panel',
    validate({ params: positiveIntParamSchema }),
    operationsController.getControlPanel
  );

  // 10.1 Event Schedule & Publish/Notify
  router.post(
    '/events/:id/schedule/sessions',
    validate({ params: positiveIntParamSchema, body: scheduleSessionBodySchema }),
    operationsController.createSession
  );
  router.patch(
    '/events/:id/schedule/sessions/:sessionId',
    validate({ params: sessionParamSchema, body: scheduleSessionBodySchema.partial() }),
    operationsController.updateSession
  );
  router.delete(
    '/events/:id/schedule/sessions/:sessionId',
    validate({ params: sessionParamSchema }),
    operationsController.deleteSession
  );
  router.post(
    '/events/:id/schedule/publish',
    validate({ params: positiveIntParamSchema, body: schedulePublishNotifySchema }),
    operationsController.publishSchedule
  );

  // 10.2 Tournament Rounds, Fixture Generation & Match Scoring
  router.post(
    '/events/:id/tournament/rounds',
    validate({ params: positiveIntParamSchema, body: tournamentRoundBodySchema }),
    operationsController.createRound
  );
  router.post(
    '/events/:id/tournament/generate',
    validate({ params: positiveIntParamSchema, body: autoGenerateBracketSchema }),
    operationsController.generateFixtures
  );
  router.post(
    '/events/:id/tournament/matches',
    validate({ params: positiveIntParamSchema, body: tournamentMatchBodySchema }),
    operationsController.createMatch
  );
  router.patch(
    '/events/:id/tournament/matches/:matchId',
    validate({ params: matchParamSchema, body: tournamentMatchUpdateSchema }),
    operationsController.updateMatch
  );

  // 10.3 Venue Management
  router.get('/venues', operationsController.listVenues);
  router.post('/venues', validate({ body: venueBodySchema }), operationsController.createVenue);
  router.patch(
    '/venues/:venueId',
    validate({ params: venueParamSchema, body: venueBodySchema.partial() }),
    operationsController.updateVenue
  );

  // 10.4 Operational Checklist
  router.post(
    '/events/:id/checklist',
    validate({ params: positiveIntParamSchema, body: checklistItemBodySchema }),
    operationsController.createChecklistItem
  );
  router.patch(
    '/events/:id/checklist/:itemId',
    validate({ params: itemParamSchema, body: checklistToggleBodySchema }),
    operationsController.updateChecklistItem
  );

  // 10.5 Emergency Contacts & Incidents
  router.patch(
    '/events/:id/emergency-contacts',
    validate({ params: positiveIntParamSchema, body: emergencyContactsBodySchema }),
    operationsController.updateEmergencyContacts
  );
  router.post(
    '/events/:id/incidents',
    validate({ params: positiveIntParamSchema, body: incidentReportBodySchema }),
    operationsController.reportIncident
  );
  router.patch(
    '/events/:id/incidents/:incidentId',
    validate({ params: incidentParamSchema, body: incidentUpdateBodySchema }),
    operationsController.updateIncident
  );

  return router;
}
