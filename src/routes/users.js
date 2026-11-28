import { Router } from 'express';
import {
  createUser,
  getUser,
  listUsers,
  resetUserPassword,
  updateUser,
} from '../controllers/userController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('super_admin', 'tenant_admin', 'manager'));

router.get('/', listUsers);
router.get('/:id', getUser);
router.post('/', createUser);
router.patch('/:id', updateUser);
router.patch('/:id/password', resetUserPassword);

export default router;
