import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import User from '../src/models/User.js';

export const api = () => request(app);

export const PASSWORD = 'password123';

let counter = 0;
export const unique = (prefix) => `${prefix}-${Date.now()}-${++counter}`;

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

// Registers a new hotel and returns its tenant_admin session.
export const registerTenant = async (overrides = {}) => {
  const slug = unique('hotel');
  const res = await api()
    .post('/api/auth/register')
    .send({
      tenantName: 'Test Hotel',
      tenantSlug: slug,
      email: `${slug}@example.com`,
      password: PASSWORD,
      firstName: 'Ada',
      lastName: 'Admin',
      ...overrides,
    });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return {
    token: res.body.accessToken,
    user: res.body.user,
    tenantId: res.body.user.tenantId,
    cookie: res.headers['set-cookie'][0].split(';')[0],
  };
};

// Creates a user directly in the database and logs them in.
export const createUserSession = async (tenantId, role, overrides = {}) => {
  const email = `${unique(role)}@example.com`;
  const user = await User.create({
    tenantId,
    email,
    password: PASSWORD,
    firstName: 'Test',
    lastName: role,
    role,
    ...overrides,
  });
  const res = await api().post('/api/auth/login').send({ email, password: PASSWORD });
  return { token: res.body.accessToken, user: res.body.user, id: user.id, email };
};

// Signs a token that looks like it was issued in the past.
export const oldAccessToken = (user, secondsAgo = 60) =>
  jwt.sign(
    { sub: user.id, tenantId: String(user.tenantId), role: user.role, iat: Math.floor(Date.now() / 1000) - secondsAgo },
    env.JWT_SECRET,
  );

export const oldRefreshCookie = (user, secondsAgo = 60) =>
  `refreshToken=${jwt.sign({ sub: user.id, iat: Math.floor(Date.now() / 1000) - secondsAgo }, env.JWT_REFRESH_SECRET)}`;

export const createRoom = async (token, overrides = {}) => {
  const res = await api()
    .post('/api/rooms')
    .set(bearer(token))
    .send({ number: unique('r'), type: 'double', capacity: 2, pricePerNight: 100, ...overrides });
  if (res.status !== 201) throw new Error(`createRoom failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
};

export const guest = { firstName: 'Mario', lastName: 'Rossi', email: 'mario@example.com' };

export const bookingBody = (roomId, overrides = {}) => ({
  roomId,
  checkIn: '2030-06-10',
  checkOut: '2030-06-13',
  guestCount: 1,
  guest,
  ...overrides,
});
