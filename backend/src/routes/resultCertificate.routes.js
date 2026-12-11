import { Router } from 'express';
import {
  generateCertificate,
  getEventCertificates,
  getEventResults,
  getMyCertificates,
  publishEventResult,
} from '../controllers/resultCertificate.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/events/:id/results', authenticate, authorize('Organizer', 'Admin'), publishEventResult);
router.get('/events/:id/results', getEventResults);
router.post('/events/:id/certificates', authenticate, authorize('Organizer', 'Admin'), generateCertificate);
router.get('/events/:id/certificates', authenticate, authorize('Organizer', 'Admin'), getEventCertificates);
router.get('/certificates/my', authenticate, getMyCertificates);

export default router;
