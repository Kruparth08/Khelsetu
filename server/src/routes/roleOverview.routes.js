import { Router } from 'express';
import { bibAttendanceController } from '../controllers/bibAttendance.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.js';
import { bibAttendanceService } from '../services/bibAttendance.service.js';
import { userService } from '../services/user.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { qrVerifyScanBodySchema } from '../validators/bibAttendance.validator.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';

const router = Router();

router.get('/volunteer/overview', authenticate, authorize('Volunteer'), async (req, res, next) => {
  try {
    const [profile, workspace] = await Promise.all([
      userService.getProfile(req.user.id),
      bibAttendanceService.getVolunteerWorkspace(req.user.id),
    ]);
    return sendSuccess(res, {
      message: 'Volunteer overview loaded',
      data: {
        role: 'Volunteer',
        user: profile,
        assignments: workspace.assignments,
        recentScans: workspace.recentScans,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/volunteer/events/:id/attendance',
  authenticate,
  authorize('Volunteer'),
  validate({ params: positiveIntParamSchema }),
  bibAttendanceController.getWorkspace
);

router.post(
  '/volunteer/events/:id/attendance/scan',
  authenticate,
  authorize('Volunteer'),
  validate({ params: positiveIntParamSchema, body: qrVerifyScanBodySchema }),
  bibAttendanceController.checkInByQr
);

export default router;
