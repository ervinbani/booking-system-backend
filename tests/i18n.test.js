import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { t } from '../src/i18n/index.js';
import { messages } from '../src/i18n/messages.js';
import { lang } from '../src/middleware/lang.js';
import { limiter } from '../src/middleware/rateLimit.js';
import { api, bearer, createRoom, PASSWORD, registerTenant } from './helpers.js';

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('message catalogue', () => {
  const keys = Object.keys(messages.en);

  it.each(['it', 'es'])('%s has exactly the same keys as en', (l) => {
    expect(Object.keys(messages[l]).sort()).toEqual([...keys].sort());
  });

  it.each(['it', 'es'])('%s uses the same placeholders as en', (l) => {
    for (const key of keys) expect(placeholders(messages[l][key]), key).toEqual(placeholders(messages.en[key]));
  });

  it('fills placeholders and falls back to English, then to the key', () => {
    expect(t('it', 'room.overCapacity', { capacity: 2 })).toBe('La camera può ospitare al massimo 2 persone');
    expect(t('fr', 'room.notFound')).toBe('Room not found');
    expect(t('it', 'no.such.key')).toBe('no.such.key');
  });
});

describe('translated API responses', () => {
  it('translates AppError messages and keeps a stable code', async () => {
    const login = (language) =>
      api().post('/api/auth/login').set('Accept-Language', language).send({ email: 'nobody@example.com', password: PASSWORD });

    const it_ = await login('it-IT,it;q=0.9');
    expect(it_.status).toBe(401);
    expect(it_.body).toMatchObject({ code: 'auth.invalidCredentials', message: 'Credenziali non valide' });

    const es = await login('es');
    expect(es.body).toMatchObject({ code: 'auth.invalidCredentials', message: 'Credenciales no válidas' });

    const en = await login('fr');
    expect(en.body.message).toBe('Invalid credentials');
  });

  it('translates messages with parameters', async () => {
    const { token } = await registerTenant();
    const room = await createRoom(token, { capacity: 2 });
    const res = await api()
      .post('/api/bookings')
      .set(bearer(token))
      .set('Accept-Language', 'es')
      .send({ roomId: room._id, checkIn: '2030-01-01', checkOut: '2030-01-02', guestCount: 5, guest: { firstName: 'A', lastName: 'B', email: 'a@b.it' } });
    expect(res.body).toMatchObject({ code: 'room.overCapacity', message: 'La habitación admite como máximo 2 huéspedes' });
  });

  it('translates zod and custom validation messages', async () => {
    const { token } = await registerTenant();
    const res = await api()
      .get('/api/rooms/available?checkIn=2030-01-05&checkOut=2030-01-01')
      .set(bearer(token))
      .set('Accept-Language', 'it');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('validation.failed');
    expect(res.body.message).toBe('Dati non validi');
    expect(res.body.errors).toContainEqual({
      path: 'checkOut',
      message: 'La data di check-out deve essere successiva al check-in',
    });

    const missing = await api().post('/api/auth/register').set('Accept-Language', 'it').send({});
    const tenantName = missing.body.errors.find((e) => e.path === 'tenantName');
    expect(tenantName.message).toMatch(/^Input non valido/);
  });

  it('translates invalid ids, unknown routes and malformed JSON', async () => {
    const { token } = await registerTenant();
    const badId = await api().get('/api/rooms/xyz').set(bearer(token)).set('Accept-Language', 'es');
    expect(badId.body.errors[0].message).toBe('Id no válido');

    const notFound = await api().get('/api/nope').set('Accept-Language', 'it');
    expect(notFound.body).toMatchObject({ code: 'errors.routeNotFound', message: 'Risorsa non trovata' });

    const badJson = await api()
      .post('/api/auth/login')
      .set('Accept-Language', 'it')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(badJson.status).toBe(400);
    expect(badJson.body).toMatchObject({ code: 'errors.invalidJson', message: 'Corpo JSON non valido' });
  });

  it('translates duplicate-value errors', async () => {
    const { token } = await registerTenant();
    await createRoom(token, { number: '7' });
    const res = await api()
      .post('/api/rooms')
      .set(bearer(token))
      .set('Accept-Language', 'it')
      .send({ number: '7', type: 'single', capacity: 1, pricePerNight: 10 });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('number è già in uso');
  });

  it('translates rate-limit responses', async () => {
    const app = express();
    app.use(lang);
    app.use(limiter({ limit: 1, skipInTest: false }));
    app.get('/', (_req, res) => res.json({ ok: true }));

    await request(app).get('/');
    const res = await request(app).get('/').set('Accept-Language', 'es');
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ code: 'errors.tooManyRequests', message: 'Demasiadas solicitudes, inténtalo más tarde' });
  });
});
