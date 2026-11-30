import { z } from 'zod';
import { messages } from './messages.js';

export const SUPPORTED_LANGUAGES = ['en', 'it', 'es'];
export const DEFAULT_LANGUAGE = 'en';

export const isMessageKey = (key) => typeof key === 'string' && key in messages[DEFAULT_LANGUAGE];

// Translates a message key, falling back to English, then to the key itself.
export const t = (lang, key, params = {}) => {
  const template = messages[lang]?.[key] ?? messages[DEFAULT_LANGUAGE][key] ?? key;
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
};

const zodLocales = Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l, z.locales[l]().localeError]));

// Validates with zod messages in the request language. Custom messages set on
// a schema (our message keys) take precedence and are translated later.
export const validate = (req, schema, data) =>
  schema.parse(data, { error: zodLocales[req.lang] ?? zodLocales[DEFAULT_LANGUAGE] });
