import { Router } from 'express';
import { z } from 'zod';
import { organizerController } from '../controllers/organizer.controller.js';
import { phase13_14_15Controller } from '../controllers/phase13_14_15.controller.js';
import { volunteerController } from '../controllers/volunteer.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import {
  handleAdminImageUpload,
  handleVerificationDocUpload,
} from '../middleware/upload.middleware.js';
import validate from '../middleware/validate.js';
import { createEventBibAttendanceRouter } from './bibAttendance.routes.js';
import { createPhase13And14EventRouter } from './budgetAndMessaging.routes.js';
import { createOperationsRouter } from './operations.routes.js';
import { createPhase11And12Router } from './phase11_12.routes.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import { reportQuerySchema } from '../validators/phase13_14_15.validator.js';
import {
  organizerCreateTaskSchema,
  organizerUpdateTaskSchema,
} from '../validators/volunteer.validator.js';
import {
  eventAnnouncementBodySchema,
  eventDraftSchema,
  organizerEventSponsorSchema,
  organizerProfileSchema,
  organizerRefundDecisionSchema,
  postApprovalManageSchema,
  registrationFieldBodySchema,
  scheduleItemSchema,
  volunteerAssignBodySchema,
  volunteerAssignStatusSchema,
} from '../validators/organizer.validator.js';

const fieldParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  fieldId: z.coerce.number().int().positive(),
});

const waitlistParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  regId: z.coerce.number().int().positive(),
});

const volunteerIdParamSchema = z.object({
  volunteerId: z.coerce.number().int().positive(),
});

const taskParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  taskId: z.coerce.number().int().positive(),
});

const assignmentParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  assignmentId: z.coerce.number().int().positive(),
});

const refundParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  refundId: z.coerce.number().int().positive(),
});

const router = Router();

router.use(authenticate, authorize('Organizer'));

// 5.1 Organizer Profile
router.get('/profile', organizerController.getProfile);
router.patch('/profile', validate({ body: organizerProfileSchema }), organizerController.updateProfile);
router.post('/profile/logo', handleAdminImageUpload, organizerController.uploadLogo);
router.post('/profile/verification-doc', handleVerificationDocUpload, organizerController.uploadVerificationDoc);

// 5.2 Organizer Overview & Reference Data
router.get('/overview', organizerController.getOverview);
router.get('/wizard-ref', organizerController.getWizardRefData);

// 5.3 & 5.4 Event Creation Wizard & Approval Submission
router.get('/events', organizerController.listEvents);
router.post('/events', validate({ body: eventDraftSchema }), organizerController.createDraftEvent);
router.put(
  '/events/:id/draft',
  validate({ params: positiveIntParamSchema, body: eventDraftSchema }),
  organizerController.updateDraftEvent
);
router.delete(
  '/events/:id/draft',
  validate({ params: positiveIntParamSchema }),
  organizerController.deleteDraftEvent
);
router.post(
  '/events/:id/submit',
  validate({ params: positiveIntParamSchema }),
  organizerController.submitForApproval
);
router.post('/uploads/image', handleAdminImageUpload, organizerController.uploadEventImage);

// 5.5 Post-Approval Event Management
router.get(
  '/events/:id/workspace',
  validate({ params: positiveIntParamSchema }),
  organizerController.getEventWorkspace
);
router.patch(
  '/events/:id/manage',
  validate({ params: positiveIntParamSchema, body: postApprovalManageSchema }),
  organizerController.updateManagedEvent
);
router.post(
  '/events/:id/schedules',
  validate({ params: positiveIntParamSchema, body: scheduleItemSchema }),
  organizerController.addSchedule
);
router.post(
  '/events/:id/volunteers',
  validate({ params: positiveIntParamSchema, body: volunteerAssignBodySchema }),
  organizerController.assignVolunteer
);
router.patch(
  '/events/:id/volunteers/:assignmentId',
  validate({ params: assignmentParamSchema, body: volunteerAssignStatusSchema }),
  organizerController.updateVolunteerAssignment
);
router.get('/volunteers/directory', volunteerController.browseDirectory);
router.get(
  '/volunteers/:volunteerId/history',
  validate({ params: volunteerIdParamSchema }),
  volunteerController.getVolunteerHistory
);
router.post(
  '/events/:id/volunteers/:assignmentId/tasks',
  validate({ params: assignmentParamSchema, body: organizerCreateTaskSchema }),
  volunteerController.createTask
);
router.patch(
  '/events/:id/tasks/:taskId',
  validate({ params: taskParamSchema, body: organizerUpdateTaskSchema }),
  volunteerController.updateTask
);
router.post(
  '/events/:id/announcements',
  validate({ params: positiveIntParamSchema, body: eventAnnouncementBodySchema }),
  organizerController.sendAnnouncement
);
router.patch(
  '/events/:id/refunds/:refundId',
  validate({ params: refundParamSchema, body: organizerRefundDecisionSchema }),
  organizerController.decideRefund
);
router.post(
  '/events/:id/sponsors',
  validate({ params: positiveIntParamSchema, body: organizerEventSponsorSchema }),
  organizerController.linkSponsor
);
router.post(
  '/events/:id/registration-fields',
  validate({ params: positiveIntParamSchema, body: registrationFieldBodySchema }),
  organizerController.addRegistrationField
);
router.delete(
  '/events/:id/registration-fields/:fieldId',
  validate({ params: fieldParamSchema }),
  organizerController.removeRegistrationField
);
router.post(
  '/events/:id/waitlist/:regId/promote',
  validate({ params: waitlistParamSchema }),
  organizerController.promoteWaitlist
);

router.get(
  '/analytics',
  validate({ query: reportQuerySchema }),
  phase13_14_15Controller.getOrganizerAnalytics
);
router.get(
  '/reports',
  validate({ query: reportQuerySchema }),
  phase13_14_15Controller.getOrganizerReport
);

router.use('/', createEventBibAttendanceRouter());
router.use('/', createOperationsRouter());
router.use('/', createPhase11And12Router());
router.use('/', createPhase13And14EventRouter());

export default router;
