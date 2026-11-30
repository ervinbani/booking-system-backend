import { z } from 'zod';
import { ROOM_TYPES } from '../models/Room.js';
import { isoDate, pagination } from './common.js';

export const createRoomSchema = z.object({
  number: z.string().trim().min(1).max(20),
  type: z.enum(ROOM_TYPES),
  capacity: z.number().int().min(1).max(20),
  pricePerNight: z.number().nonnegative(),
  floor: z.number().int().optional(),
  description: z.string().trim().max(1000).optional(),
  isActive: z.boolean().optional(),
});

export const updateRoomSchema = createRoomSchema.partial();

export const listRoomsSchema = z.object({
  type: z.enum(ROOM_TYPES).optional(),
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  ...pagination,
});

export const availabilitySchema = z
  .object({
    checkIn: isoDate,
    checkOut: isoDate,
    guests: z.coerce.number().int().min(1).default(1),
  })
  .refine((d) => d.checkOut > d.checkIn, { message: 'validation.checkOutAfterCheckIn', path: ['checkOut'] });
