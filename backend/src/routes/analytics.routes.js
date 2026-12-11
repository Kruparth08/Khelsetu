import { Router } from 'express';
import { getAdminAnalytics, getEventReports } from '../controllers/analytics.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/admin/analytics', authenticate, authorize('Admin'), getAdminAnalytics);
router.get('/event-reports', authenticate, authorize('Admin', 'Organizer'), getEventReports);

export default router;
