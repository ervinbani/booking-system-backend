import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { changePassword, login, logout, me, refresh, register } from '../controllers/authController.js';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many attempts, try again later' },
});

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', authenticate, me);
router.patch('/password', authLimiter, authenticate, changePassword);

export default router;
