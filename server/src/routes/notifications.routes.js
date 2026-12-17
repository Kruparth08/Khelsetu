import { Router } from 'express';
import { phase13_14_15Controller } from '../controllers/phase13_14_15.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import { notificationPreferenceBodySchema } from '../validators/phase13_14_15.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', phase13_14_15Controller.listNotifications);
router.patch('/read-all', phase13_14_15Controller.markAllNotificationsRead);
router.get('/preferences', phase13_14_15Controller.getNotificationPreferences);
router.put(
  '/preferences',
  validate({ body: notificationPreferenceBodySchema }),
  phase13_14_15Controller.updateNotificationPreferences
);
router.patch(
  '/:id/read',
  validate({ params: positiveIntParamSchema }),
  phase13_14_15Controller.markNotificationRead
);
router.post(
  '/:id/retry-email',
  validate({ params: positiveIntParamSchema }),
  phase13_14_15Controller.retryNotificationEmail
);

export default router;
