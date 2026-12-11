import { Router } from 'express';
import {
  createCategory,
  createSubcategory,
  deleteCategory,
  deleteSubcategory,
  listCategories,
  listSubcategories,
  updateCategory,
  updateSubcategory,
} from '../controllers/category.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/event-categories', listCategories);
router.post('/event-categories', authenticate, authorize('Admin'), createCategory);
router.put('/event-categories/:id', authenticate, authorize('Admin'), updateCategory);
router.delete('/event-categories/:id', authenticate, authorize('Admin'), deleteCategory);

router.get('/event-subcategories', listSubcategories);
router.post('/event-subcategories', authenticate, authorize('Admin'), createSubcategory);
router.put('/event-subcategories/:id', authenticate, authorize('Admin'), updateSubcategory);
router.delete('/event-subcategories/:id', authenticate, authorize('Admin'), deleteSubcategory);

export default router;
