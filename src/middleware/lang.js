const SUPPORTED = ['en', 'it', 'es'];

export const lang = (req, _res, next) => {
  const header = req.headers['accept-language'] || '';
  const preferred = header
    .split(',')
    .map((part) => part.split(';')[0].trim().toLowerCase().split('-')[0])
    .find((code) => SUPPORTED.includes(code));
  req.lang = preferred || 'en';
  next();
};
