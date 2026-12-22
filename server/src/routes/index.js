import { Router } from 'express';
import adminUsersRoutes from './adminUsers.routes.js';
import aiIntelligenceRoutes from './aiIntelligence.routes.js';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';
import notificationsRoutes from './notifications.routes.js';
import organizerRoutes from './organizer.routes.js';
import participantRoutes from './participant.routes.js';
import paymentsRoutes from './payments.routes.js';
import publicRoutes from './public.routes.js';
import supportRoutes from './support.routes.js';
import usersRoutes from './users.routes.js';
import volunteerRoutes from './volunteer.routes.js';

const router = Router();

router.use('/', healthRoutes);
router.use('/public', publicRoutes);
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/support', supportRoutes);
router.use('/admin', adminUsersRoutes);
router.use('/organizer', organizerRoutes);
router.use('/participant', participantRoutes);
router.use('/payments', paymentsRoutes);
router.use('/volunteer', volunteerRoutes);
router.use('/ai', aiIntelligenceRoutes);

export default router;
