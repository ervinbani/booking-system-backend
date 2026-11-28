import { Router } from 'express';
import {
  createBooking,
  getBooking,
  listBookings,
  updateBooking,
  updateBookingStatus,
} from '../controllers/bookingController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', listBookings);
router.get('/:id', getBooking);
router.post('/', createBooking);
router.patch('/:id', updateBooking);
router.patch('/:id/status', updateBookingStatus);

export default router;
