import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { isMessageKey, t } from '../i18n/index.js';
import { AppError } from '../utils/AppError.js';

// Our schemas use message keys as custom messages; zod's own messages are
// already in the request language.
const issueMessage = (lang, message) => (isMessageKey(message) ? t(lang, message) : message);

export const errorHandler = (err, req, res, _next) => {
  const lang = req.lang;
  let statusCode = err.statusCode || 500;
  let code;
  let params;
  let errors;

  if (err instanceof AppError) {
    code = err.code;
    params = err.params;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'validation.failed';
    errors = err.issues.map((i) => ({ path: i.path.join('.'), message: issueMessage(lang, i.message) }));
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'errors.duplicate';
    // Compound unique indexes start with tenantId; report the field the user chose.
    const fields = Object.keys(err.keyValue ?? {}).filter((f) => f !== 'tenantId');
    params = { field: fields.at(-1) ?? 'value' };
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'errors.invalidField';
    params = { field: err.path };
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'validation.failed';
    errors = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'errors.invalidJson';
  } else if (statusCode === 500) {
    code = 'errors.internal';
  }

  if (env.NODE_ENV === 'development') console.error('ERROR:', err);

  let message = code ? t(lang, code, params) : err.message;
  // In development, show the real cause of unexpected errors.
  if (statusCode === 500 && env.NODE_ENV === 'development') message = err.message || message;

  res.status(statusCode).json({
    success: false,
    ...(code && { code }),
    message,
    ...(errors && { errors }),
    ...(env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
