import { Router } from 'express';
import {
  addGalleryImage,
  deleteGalleryImage,
  getEventFeedback,
  getEventGallery,
  submitEventFeedback,
} from '../controllers/galleryFeedback.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/events/:id/gallery', authenticate, authorize('Organizer', 'Admin'), addGalleryImage);
router.get('/events/:id/gallery', getEventGallery);
router.delete('/event-gallery/:id', authenticate, authorize('Organizer', 'Admin'), deleteGalleryImage);

router.post('/events/:id/feedback', authenticate, authorize('Participant', 'Volunteer', 'Admin'), submitEventFeedback);
router.get('/events/:id/feedback', getEventFeedback);

export default router;
