import { Router } from 'express';
import {
  approveEvent,
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  listPendingEvents,
  rejectEvent,
  updateEvent,
} from '../controllers/event.controller.js';
import { authenticate, authorize, optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/events', optionalAuth, listEvents);
router.get('/events/pending', authenticate, authorize('Admin'), listPendingEvents);
router.get('/events/:id', optionalAuth, getEventById);
router.post('/events', authenticate, authorize('Organizer', 'Admin'), createEvent);
router.put('/events/:id', authenticate, authorize('Organizer', 'Admin'), updateEvent);
router.delete('/events/:id', authenticate, authorize('Organizer', 'Admin'), deleteEvent);
router.patch('/events/:id/approve', authenticate, authorize('Admin'), approveEvent);
router.patch('/events/:id/reject', authenticate, authorize('Admin'), rejectEvent);

export default router;
