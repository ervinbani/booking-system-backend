import { t } from '../i18n/index.js';

// `code` is a message key from src/i18n/messages.js. The error handler
// translates it into the request language; `message` stays English for logs.
export class AppError extends Error {
  constructor(code, statusCode = 500, params = {}) {
    super(t('en', code, params));
    this.code = code;
    this.statusCode = statusCode;
    this.params = params;
  }
}
