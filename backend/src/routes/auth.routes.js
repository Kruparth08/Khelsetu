import { Router } from 'express';
import { bootstrapAdmin, getMe, login, register, updateProfile } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, updateProfile);
router.post('/bootstrap-admin', bootstrapAdmin);

export default router;
