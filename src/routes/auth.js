import { Router } from 'express';
import { changePassword, login, logout, me, refresh, register } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { limiter } from '../middleware/rateLimit.js';

const router = Router();

const authLimiter = limiter({ limit: 20, code: 'auth.tooManyAttempts' });

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', authenticate, me);
router.patch('/password', authLimiter, authenticate, changePassword);

export default router;
