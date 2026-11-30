import { describe, expect, it } from 'vitest';
import User from '../src/models/User.js';
import RefreshToken from '../src/models/RefreshToken.js';
import { api, bearer, oldAccessToken, PASSWORD, refreshCookieFrom, registerTenant } from './helpers.js';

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

describe('refresh token storage', () => {
  it('rotates the token on every refresh', async () => {
    const { cookie } = await registerTenant();
    const res = await api().post('/api/auth/refresh').set('Cookie', cookie);
    const next = refreshCookieFrom(res);
    expect(next).not.toBe(cookie);
    expect((await api().post('/api/auth/refresh').set('Cookie', next)).status).toBe(200);
  });

  it('revokes the token on logout', async () => {
    const { cookie } = await registerTenant();
    await api().post('/api/auth/logout').set('Cookie', cookie);
    expect((await api().post('/api/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('logging out one device keeps the other logged in', async () => {
    const { user, cookie: deviceA } = await registerTenant();
    const login = await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    const deviceB = refreshCookieFrom(login);

    await api().post('/api/auth/logout').set('Cookie', deviceA);
    expect((await api().post('/api/auth/refresh').set('Cookie', deviceB)).status).toBe(200);
  });

  it('ends all sessions when an already-used token is reused', async () => {
    const { user, cookie: stolen } = await registerTenant();
    const login = await api().post('/api/auth/login').send({ email: user.email, password: PASSWORD });
    const otherDevice = refreshCookieFrom(login);

    const rotated = refreshCookieFrom(await api().post('/api/auth/refresh').set('Cookie', stolen));
    expect((await api().post('/api/auth/refresh').set('Cookie', stolen)).status).toBe(401);

    expect((await api().post('/api/auth/refresh').set('Cookie', rotated)).status).toBe(401);
    expect((await api().post('/api/auth/refresh').set('Cookie', otherDevice)).status).toBe(401);
    expect(await RefreshToken.countDocuments({ user: user.id })).toBe(0);
  });

  it('sets the cookie expiry from the token lifetime', async () => {
    const res = await api().post('/api/auth/login').send({ email: (await registerTenant()).user.email, password: PASSWORD });
    const expires = new Date(res.headers['set-cookie'][0].match(/Expires=([^;]+)/)[1]);
    const days = (expires - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(1);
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
    const { token, user, cookie: oldCookie } = await registerTenant();
    const oldToken = oldAccessToken(user);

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
