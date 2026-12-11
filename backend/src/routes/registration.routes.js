import { Router } from 'express';
import {
  deleteRegistration,
  getAllParticipantsAdmin,
  getEventRegistrations,
  getMyRegistrations,
  markParticipantAttendance,
  registerForEvent,
  updateRegistrationStatus,
} from '../controllers/registration.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/event-registrations', authenticate, authorize('Participant', 'Admin'), registerForEvent);
router.get('/event-registrations/my', authenticate, getMyRegistrations);
router.get('/events/:id/registrations', authenticate, authorize('Organizer', 'Admin'), getEventRegistrations);
router.get('/admin/participants', authenticate, authorize('Admin'), getAllParticipantsAdmin);
router.patch('/event-registrations/:id/status', authenticate, updateRegistrationStatus);
router.delete('/event-registrations/:id', authenticate, deleteRegistration);
router.post('/events/:id/participant-attendance', authenticate, authorize('Organizer', 'Admin'), markParticipantAttendance);

export default router;
