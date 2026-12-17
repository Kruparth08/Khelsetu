import { Router } from 'express';
import { z } from 'zod';
import { bibAttendanceController } from '../controllers/bibAttendance.controller.js';
import { volunteerController } from '../controllers/volunteer.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.js';
import { qrVerifyScanBodySchema } from '../validators/bibAttendance.validator.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import {
  volunteerApplyEventSchema,
  volunteerCheckInOutSchema,
  volunteerFeedbackBodySchema,
  volunteerProfileBodySchema,
  volunteerRespondAssignmentSchema,
  volunteerTaskStatusSchema,
} from '../validators/volunteer.validator.js';

const eventIdParam = z.object({ eventId: z.coerce.number().int().positive() });
const assignmentIdParam = z.object({ assignmentId: z.coerce.number().int().positive() });
const taskIdParam = z.object({ taskId: z.coerce.number().int().positive() });

const router = Router();

router.use(authenticate, authorize('Volunteer'));

// 9.1 & 9.3 Dashboard & Profile
router.get('/overview', volunteerController.getOverview);
router.get('/profile', volunteerController.getProfile);
router.patch('/profile', validate({ body: volunteerProfileBodySchema }), volunteerController.updateProfile);

// 9.1 Application to available events
router.post(
  '/events/:eventId/apply',
  validate({ params: eventIdParam, body: volunteerApplyEventSchema }),
  volunteerController.applyForEvent
);

// 9.3 Assignment accept/reject, shift check-in/check-out, task lifecycle & feedback
router.post(
  '/assignments/:assignmentId/respond',
  validate({ params: assignmentIdParam, body: volunteerRespondAssignmentSchema }),
  volunteerController.respondToAssignment
);
router.post(
  '/assignments/:assignmentId/check-in-out',
  validate({ params: assignmentIdParam, body: volunteerCheckInOutSchema }),
  volunteerController.checkInOrOut
);
router.patch(
  '/tasks/:taskId/status',
  validate({ params: taskIdParam, body: volunteerTaskStatusSchema }),
  volunteerController.updateTaskStatus
);
router.post(
  '/feedback',
  validate({ body: volunteerFeedbackBodySchema }),
  volunteerController.submitFeedback
);

// Phase 8 Volunteer QR Attendance Gate Check-In
router.get(
  '/events/:id/attendance',
  validate({ params: positiveIntParamSchema }),
  bibAttendanceController.getWorkspace
);
router.post(
  '/events/:id/attendance/scan',
  validate({ params: positiveIntParamSchema, body: qrVerifyScanBodySchema }),
  bibAttendanceController.checkInByQr
);

export default router;
