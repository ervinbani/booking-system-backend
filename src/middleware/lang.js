import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '../i18n/index.js';

export const lang = (req, _res, next) => {
  const header = req.headers['accept-language'] || '';
  const preferred = header
    .split(',')
    .map((part) => part.split(';')[0].trim().toLowerCase().split('-')[0])
    .find((code) => SUPPORTED_LANGUAGES.includes(code));
  req.lang = preferred || DEFAULT_LANGUAGE;
  next();
};
