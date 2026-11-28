import { z } from 'zod';
import { ROLES } from '../models/User.js';
import { password } from './auth.js';
import { pagination } from './common.js';

// super_admin can never be assigned through the API.
const assignableRole = z.enum(ROLES.filter((r) => r !== 'super_admin'));

export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password,
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  role: assignableRole.default('staff'),
});

export const updateUserSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    role: assignableRole,
    isActive: z.boolean(),
  })
  .partial();

export const resetPasswordSchema = z.object({ password });

export const listUsersSchema = z.object({
  role: z.enum(ROLES).optional(),
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  search: z.string().trim().max(100).optional(),
  ...pagination,
});
