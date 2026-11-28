import { Router } from 'express';
import {
  availableRooms,
  createRoom,
  deleteRoom,
  getRoom,
  listRooms,
  updateRoom,
} from '../controllers/roomController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();
const admins = authorize('super_admin', 'tenant_admin', 'manager');

router.use(authenticate);

router.get('/', listRooms);
router.get('/available', availableRooms);
router.get('/:id', getRoom);
router.post('/', admins, createRoom);
router.patch('/:id', admins, updateRoom);
router.delete('/:id', admins, deleteRoom);

export default router;
