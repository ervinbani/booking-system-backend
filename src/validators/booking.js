import { z } from 'zod';
import { BOOKING_STATUSES } from '../models/Booking.js';
import { isoDate, objectId, pagination } from './common.js';

const guestSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(30).optional(),
});

const datesInOrder = (d) => !d.checkIn || !d.checkOut || d.checkOut > d.checkIn;
const datesMessage = { message: 'validation.checkOutAfterCheckIn', path: ['checkOut'] };

export const createBookingSchema = z
  .object({
    roomId: objectId,
    checkIn: isoDate,
    checkOut: isoDate,
    guestCount: z.number().int().min(1),
    guest: guestSchema,
    notes: z.string().trim().max(2000).optional(),
    status: z.enum(['pending', 'confirmed']).default('pending'),
  })
  .refine(datesInOrder, datesMessage);

export const updateBookingSchema = z
  .object({
    roomId: objectId,
    checkIn: isoDate,
    checkOut: isoDate,
    guestCount: z.number().int().min(1),
    guest: guestSchema.partial(),
    notes: z.string().trim().max(2000),
  })
  .partial()
  .refine(datesInOrder, datesMessage);

export const updateStatusSchema = z.object({
  status: z.enum(BOOKING_STATUSES),
});

export const listBookingsSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  roomId: objectId.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  ...pagination,
});
