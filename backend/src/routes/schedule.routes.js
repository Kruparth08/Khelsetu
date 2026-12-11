import { Router } from 'express';
import {
  createEventSchedule,
  deleteEventSchedule,
  getEventSchedules,
  updateEventSchedule,
} from '../controllers/schedule.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/events/:id/schedules', getEventSchedules);
router.post('/events/:id/schedules', authenticate, authorize('Organizer', 'Admin'), createEventSchedule);
router.put('/event-schedules/:id', authenticate, authorize('Organizer', 'Admin'), updateEventSchedule);
router.delete('/event-schedules/:id', authenticate, authorize('Organizer', 'Admin'), deleteEventSchedule);

export default router;
