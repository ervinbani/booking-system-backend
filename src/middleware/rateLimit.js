import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { t } from '../i18n/index.js';

// Rate limiter that answers in the request language with the API's JSON error shape.
// Disabled under NODE_ENV=test unless skipInTest is false.
export const limiter = ({ windowMs = 15 * 60 * 1000, limit, code = 'errors.tooManyRequests', skipInTest = true }) =>
  rateLimit({
    windowMs,
    limit,
    skip: () => skipInTest && env.NODE_ENV === 'test',
    message: (req) => ({ success: false, code, message: t(req.lang, code) }),
  });
