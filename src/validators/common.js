import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'validation.invalidId');

// Date-only string (YYYY-MM-DD) converted to a Date at UTC midnight.
export const isoDate = z.iso.date().transform((s) => new Date(`${s}T00:00:00.000Z`));

export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
