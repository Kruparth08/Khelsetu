import { Router } from 'express';
import {
  assignOrRequestVolunteer,
  getEventVolunteers,
  getMyVolunteerAssignments,
  listAllVolunteersAdmin,
  listAvailableVolunteerEvents,
  markVolunteerAttendance,
  updateVolunteerAssignment,
} from '../controllers/volunteer.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/volunteers/available-events', authenticate, authorize('Volunteer', 'Admin'), listAvailableVolunteerEvents);
router.get('/volunteers/my-assignments', authenticate, authorize('Volunteer', 'Admin'), getMyVolunteerAssignments);
router.get('/admin/volunteers', authenticate, authorize('Admin'), listAllVolunteersAdmin);
router.post('/events/:id/volunteers', authenticate, authorize('Volunteer', 'Organizer', 'Admin'), assignOrRequestVolunteer);
router.get('/events/:id/volunteers', authenticate, authorize('Organizer', 'Admin'), getEventVolunteers);
router.patch('/event-volunteers/:id', authenticate, authorize('Organizer', 'Admin'), updateVolunteerAssignment);
router.post('/event-volunteers/:id/attendance', authenticate, authorize('Volunteer', 'Organizer', 'Admin'), markVolunteerAttendance);

export default router;
