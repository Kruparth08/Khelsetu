import { Router } from 'express';
import {
  addBudgetItem,
  addEventSponsor,
  createOrUpdateBudget,
  createSponsor,
  deleteBudgetItem,
  deleteSponsor,
  getEventBudget,
  getEventSponsors,
  listSponsors,
  removeEventSponsor,
  updateBudgetItem,
} from '../controllers/budgetSponsor.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/events/:id/budget', authenticate, authorize('Organizer', 'Admin'), createOrUpdateBudget);
router.get('/events/:id/budget', authenticate, authorize('Organizer', 'Admin'), getEventBudget);
router.post('/events/:id/budget/items', authenticate, authorize('Organizer', 'Admin'), addBudgetItem);
router.put('/event-budget-items/:id', authenticate, authorize('Organizer', 'Admin'), updateBudgetItem);
router.delete('/event-budget-items/:id', authenticate, authorize('Organizer', 'Admin'), deleteBudgetItem);

router.get('/sponsors', listSponsors);
router.post('/sponsors', authenticate, authorize('Admin', 'Organizer'), createSponsor);
router.delete('/sponsors/:id', authenticate, authorize('Admin'), deleteSponsor);
router.get('/events/:id/sponsors', getEventSponsors);
router.post('/events/:id/sponsors', authenticate, authorize('Organizer', 'Admin'), addEventSponsor);
router.delete('/event-sponsors/:id', authenticate, authorize('Organizer', 'Admin'), removeEventSponsor);

export default router;
