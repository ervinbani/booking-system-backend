import { beforeEach, describe, expect, it } from 'vitest';
import RefreshToken from '../src/models/RefreshToken.js';
import { api, bearer, createUserSession, oldAccessToken, PASSWORD, registerTenant } from './helpers.js';

let admin;

const newUser = (overrides = {}) => ({
  email: `u${Math.random().toString(36).slice(2)}@example.com`,
  password: PASSWORD,
  firstName: 'New',
  lastName: 'User',
  ...overrides,
});

beforeEach(async () => {
  admin = await registerTenant();
});

describe('access to /api/users', () => {
  it('is limited to admins and managers', async () => {
    const leader = await createUserSession(admin.tenantId, 'team_leader');
    const staff = await createUserSession(admin.tenantId, 'staff');
    const manager = await createUserSession(admin.tenantId, 'manager');
    expect((await api().get('/api/users')).status).toBe(401);
    expect((await api().get('/api/users').set(bearer(staff.token))).status).toBe(403);
    expect((await api().get('/api/users').set(bearer(leader.token))).status).toBe(403);
    expect((await api().get('/api/users').set(bearer(manager.token))).status).toBe(200);
  });
});

describe('POST /api/users', () => {
  it('creates a user with staff as the default role and no password in the response', async () => {
    const res = await api().post('/api/users').set(bearer(admin.token)).send(newUser());
    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('staff');
    expect(res.body.data.tenantId).toBe(admin.tenantId);
    expect(res.body.data).not.toHaveProperty('password');
  });

  it('only allows roles below your own', async () => {
    const create = (token, role) => api().post('/api/users').set(bearer(token)).send(newUser({ role }));
    expect((await create(admin.token, 'manager')).status).toBe(201);
    expect((await create(admin.token, 'tenant_admin')).status).toBe(403);
    expect((await create(admin.token, 'super_admin')).status).toBe(400);

    const manager = await createUserSession(admin.tenantId, 'manager');
    expect((await create(manager.token, 'team_leader')).status).toBe(201);
    expect((await create(manager.token, 'manager')).status).toBe(403);
  });

  it('rejects duplicate emails and weak passwords', async () => {
    const body = newUser();
    await api().post('/api/users').set(bearer(admin.token)).send(body);
    expect((await api().post('/api/users').set(bearer(admin.token)).send(body)).status).toBe(409);
    expect((await api().post('/api/users').set(bearer(admin.token)).send(newUser({ password: 'short' }))).status).toBe(400);
  });
});

describe('GET /api/users', () => {
  it('filters by role and searches by name or email', async () => {
    await api().post('/api/users').set(bearer(admin.token)).send(newUser({ firstName: 'Sara', role: 'manager' }));
    await api().post('/api/users').set(bearer(admin.token)).send(newUser({ firstName: 'Luca' }));

    const list = (q) => api().get(`/api/users?${q}`).set(bearer(admin.token));
    expect((await list('')).body.total).toBe(3);
    expect((await list('role=manager')).body.total).toBe(1);
    expect((await list('search=sar')).body.total).toBe(1);
    expect((await list('search=.*')).body.total).toBe(0);
  });

  it('isolates users between hotels', async () => {
    const other = await registerTenant();
    expect((await api().get('/api/users').set(bearer(other.token))).body.total).toBe(1);
    expect((await api().get(`/api/users/${admin.user.id}`).set(bearer(other.token))).status).toBe(404);
    expect((await api().patch(`/api/users/${admin.user.id}`).set(bearer(other.token)).send({ isActive: false })).status).toBe(404);
  });
});

describe('PATCH /api/users/:id', () => {
  it('lets a manager promote staff up to team_leader only', async () => {
    const manager = await createUserSession(admin.tenantId, 'manager');
    const staff = await createUserSession(admin.tenantId, 'staff');
    const promote = (role) => api().patch(`/api/users/${staff.id}`).set(bearer(manager.token)).send({ role });
    expect((await promote('team_leader')).body.data.role).toBe('team_leader');
    expect((await promote('manager')).status).toBe(403);
  });

  it('blocks managing users at or above your own role, and yourself', async () => {
    const manager = await createUserSession(admin.tenantId, 'manager');
    const peer = await createUserSession(admin.tenantId, 'manager');
    expect((await api().patch(`/api/users/${admin.user.id}`).set(bearer(manager.token)).send({ firstName: 'X' })).status).toBe(403);
    expect((await api().patch(`/api/users/${peer.id}`).set(bearer(manager.token)).send({ firstName: 'X' })).status).toBe(403);
    expect((await api().patch(`/api/users/${admin.user.id}`).set(bearer(admin.token)).send({ isActive: false })).status).toBe(403);
  });

  it('deactivating a user blocks their token and login', async () => {
    const staff = await createUserSession(admin.tenantId, 'staff');
    const res = await api().patch(`/api/users/${staff.id}`).set(bearer(admin.token)).send({ isActive: false });
    expect(res.body.data.isActive).toBe(false);
    expect(await RefreshToken.countDocuments({ user: staff.id })).toBe(0);
    expect((await api().get('/api/auth/me').set(bearer(staff.token))).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: staff.email, password: PASSWORD })).status).toBe(401);
  });
});

describe('PATCH /api/users/:id/password', () => {
  it('resets the password and revokes existing tokens', async () => {
    const staff = await createUserSession(admin.tenantId, 'staff');
    const oldToken = oldAccessToken(staff.user);

    const res = await api().patch(`/api/users/${staff.id}/password`).set(bearer(admin.token)).send({ password: 'brandnew123' });
    expect(res.status).toBe(200);
    expect(await RefreshToken.countDocuments({ user: staff.id })).toBe(0);
    expect((await api().get('/api/auth/me').set(bearer(oldToken))).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: staff.email, password: PASSWORD })).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: staff.email, password: 'brandnew123' })).status).toBe(200);
  });
});
