import { describe, expect, it } from 'vitest';
import User from '../src/models/User.js';
import { api, bearer, oldAccessToken, oldRefreshCookie, PASSWORD, registerTenant } from './helpers.js';

describe('GET /api/health', () => {
  it('responds', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await api().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('POST /api/auth/register', () => {
  it('creates a tenant and its tenant_admin with a refresh cookie', async () => {
    const res = await api().post('/api/auth/register').send({
      tenantName: 'Hotel Roma',
      tenantSlug: 'hotel-roma',
      email: 'Admin@Roma.it',
      password: PASSWORD,
      firstName: 'Ada',
      lastName: 'Admin',
    });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTypeOf('string');
    expect(res.body.user).toMatchObject({ email: 'admin@roma.it', role: 'tenant_admin' });
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=.+HttpOnly/i);

    const stored = await User.findOne({ email: 'admin@roma.it' }).select('+password');
    expect(stored.password).not.toBe(PASSWORD);
  });

  it('rejects invalid input with field errors', async () => {
    const res = await api().post('/api/auth/register').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.path)).toEqual(
      expect.arrayContaining(['tenantName', 'tenantSlug', 'email', 'password']),
    );
  });

  it('rejects a duplicate slug with 409', async () => {
    await registerTenant({ tenantSlug: 'same-slug' });
    const res = await api().post('/api/auth/register').send({
      tenantName: 'Other',
      tenantSlug: 'same-slug',
      email: 'other@example.com',
      password: PASSWORD,
      firstName: 'A',
      lastName: 'B',
    });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials', async () => {
    const { user } = await registerTenant();
    const res = await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTypeOf('string');
  });

  it('rejects a wrong password', async () => {
    const { user } = await registerTenant();
    const res = await api().post('/api/auth/login').send({ email: user.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('rejects an unknown email with the same message', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid credentials');
  });
});

describe('authenticated session', () => {
  it('GET /me requires a token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set(bearer('garbage'))).status).toBe(401);
  });

  it('GET /me returns the current user', async () => {
    const { token, user } = await registerTenant();
    const res = await api().get('/api/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });

  it('POST /refresh issues a new access token from the cookie', async () => {
    const { cookie } = await registerTenant();
    const res = await api().post('/api/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTypeOf('string');
  });

  it('POST /refresh without cookie is rejected', async () => {
    expect((await api().post('/api/auth/refresh')).status).toBe(401);
  });

  it('POST /logout clears the cookie', async () => {
    const res = await api().post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=;/);
  });
});

describe('PATCH /api/auth/password', () => {
  it('rejects a wrong current password', async () => {
    const { token } = await registerTenant();
    const res = await api()
      .patch('/api/auth/password')
      .set(bearer(token))
      .send({ currentPassword: 'wrong', newPassword: 'newpassword1' });
    expect(res.status).toBe(401);
  });

  it('changes the password, returns a new session and revokes older tokens', async () => {
    const { token, user } = await registerTenant();
    const oldToken = oldAccessToken(user);
    const oldCookie = oldRefreshCookie(user);

    const res = await api()
      .patch('/api/auth/password')
      .set(bearer(token))
      .send({ currentPassword: PASSWORD, newPassword: 'newpassword1' });
    expect(res.status).toBe(200);

    expect((await api().get('/api/auth/me').set(bearer(res.body.accessToken))).status).toBe(200);
    expect((await api().get('/api/auth/me').set(bearer(oldToken))).status).toBe(401);
    expect((await api().post('/api/auth/refresh').set('Cookie', oldCookie)).status).toBe(401);

    expect((await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD })).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: user.email, password: 'newpassword1' })).status).toBe(200);
  });
});
