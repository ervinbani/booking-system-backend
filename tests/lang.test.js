import { describe, expect, it } from 'vitest';
import { lang } from '../src/middleware/lang.js';

const detect = (header) => {
  const req = { headers: header === undefined ? {} : { 'accept-language': header } };
  lang(req, {}, () => {});
  return req.lang;
};

describe('lang middleware', () => {
  it.each([
    [undefined, 'en'],
    ['it', 'it'],
    ['it-IT,it;q=0.9,en;q=0.8', 'it'],
    ['ES-es', 'es'],
    ['fr-FR,de;q=0.9,es;q=0.5', 'es'],
    ['fr-FR', 'en'],
  ])('%s -> %s', (header, expected) => {
    expect(detect(header)).toBe(expected);
  });
});
