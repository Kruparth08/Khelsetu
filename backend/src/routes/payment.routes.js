import { Router } from 'express';
import { createEventPayment, getAllEventPayments, getMyEventPayments } from '../controllers/payment.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/event-payments', authenticate, authorize('Participant', 'Admin'), createEventPayment);
router.get('/event-payments', authenticate, authorize('Admin'), getAllEventPayments);
router.get('/event-payments/my', authenticate, getMyEventPayments);

export default router;
