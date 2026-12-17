import { Router } from 'express';
import { z } from 'zod';
import { participantController } from '../controllers/participant.controller.js';
import { phase11And12Controller } from '../controllers/phase11_12.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import {
  handleAdminImageUpload,
  handleVerificationDocUpload,
} from '../middleware/upload.middleware.js';
import validate from '../middleware/validate.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import {
  cancelRegBodySchema,
  createTeamBodySchema,
  failPaymentBodySchema,
  inviteMemberBodySchema,
  participantProfileUpdateSchema,
  refundRequestBodySchema,
  registerEventBodySchema,
  respondInviteBodySchema,
  submitFeedbackBodySchema,
  verifyPaymentBodySchema,
} from '../validators/participant.validator.js';

const eventIdParam = z.object({ eventId: z.coerce.number().int().positive() });
const teamIdParam = z.object({ teamId: z.coerce.number().int().positive() });
const inviteIdParam = z.object({ invitationId: z.coerce.number().int().positive() });

const router = Router();

router.use(authenticate, authorize('Participant'));

// 6.1 Profile & Identity Doc
router.get('/profile', participantController.getProfile);
router.patch('/profile', validate({ body: participantProfileUpdateSchema }), participantController.updateProfile);
router.post('/profile/id-document', handleVerificationDocUpload, participantController.uploadIdDocument);

// 6.2 Overview Dashboard
router.get('/overview', participantController.getOverview);

// 6.3 Event Registration & Checkout Verification
router.post(
  '/events/:eventId/register',
  validate({ params: eventIdParam, body: registerEventBodySchema }),
  participantController.registerForEvent
);
router.post('/uploads/document', handleAdminImageUpload, participantController.uploadRegistrationDoc);
router.post(
  '/registrations/:id/verify-payment',
  validate({ params: positiveIntParamSchema, body: verifyPaymentBodySchema }),
  participantController.verifyPayment
);
router.post(
  '/registrations/:id/fail-payment',
  validate({ params: positiveIntParamSchema, body: failPaymentBodySchema }),
  participantController.failPayment
);
router.post(
  '/registrations/:id/retry-payment',
  validate({ params: positiveIntParamSchema }),
  participantController.retryPayment
);
router.get(
  '/registrations/:id/receipt',
  validate({ params: positiveIntParamSchema }),
  participantController.getReceipt
);

// 6.4 Registration Management, Receipt, Cancel, Refund & Feedback
router.get('/registrations/:id', validate({ params: positiveIntParamSchema }), participantController.getRegistrationDetails);
router.post(
  '/registrations/:id/cancel',
  validate({ params: positiveIntParamSchema, body: cancelRegBodySchema }),
  participantController.cancelRegistration
);
router.post(
  '/registrations/:id/refund',
  validate({ params: positiveIntParamSchema, body: refundRequestBodySchema }),
  participantController.submitRefund
);
router.post(
  '/events/:eventId/feedback',
  validate({ params: eventIdParam, body: submitFeedbackBodySchema }),
  participantController.submitFeedback
);

// 6.5 Team Management & Invitations
router.get('/teams', participantController.listTeams);
router.post('/teams', validate({ body: createTeamBodySchema }), participantController.createTeam);
router.post(
  '/teams/:teamId/invite',
  validate({ params: teamIdParam, body: inviteMemberBodySchema }),
  participantController.inviteMember
);
router.post(
  '/invitations/:invitationId/respond',
  validate({ params: inviteIdParam, body: respondInviteBodySchema }),
  participantController.respondInvitation
);

// Phase 11 Participant Achievements & PDF Certificate Download
router.get('/achievements', phase11And12Controller.getParticipantAchievements);
router.get(
  '/certificates/:certId/pdf',
  validate({ params: z.object({ certId: z.coerce.number().int().positive() }) }),
  phase11And12Controller.downloadCertificatePdf
);

export default router;
