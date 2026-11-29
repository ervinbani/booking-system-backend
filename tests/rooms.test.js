import { describe, expect, it } from 'vitest';
import { api, bearer, bookingBody, createRoom, createUserSession, registerTenant } from './helpers.js';

describe('/api/rooms', () => {
  it('requires authentication', async () => {
    expect((await api().get('/api/rooms')).status).toBe(401);
  });

  it('creates, reads, updates and lists rooms', async () => {
    const { token } = await registerTenant();
    const created = await api()
      .post('/api/rooms')
      .set(bearer(token))
      .send({ number: '101', type: 'double', capacity: 2, pricePerNight: 120 });
    expect(created.status).toBe(201);
    const id = created.body.data._id;

    const got = await api().get(`/api/rooms/${id}`).set(bearer(token));
    expect(got.body.data.number).toBe('101');

    const updated = await api().patch(`/api/rooms/${id}`).set(bearer(token)).send({ pricePerNight: 150 });
    expect(updated.body.data.pricePerNight).toBe(150);

    await createRoom(token, { type: 'suite' });
    const all = await api().get('/api/rooms').set(bearer(token));
    expect(all.body.total).toBe(2);
    const suites = await api().get('/api/rooms?type=suite').set(bearer(token));
    expect(suites.body.total).toBe(1);
  });

  it('rejects a duplicate room number in the same hotel', async () => {
    const { token } = await registerTenant();
    await createRoom(token, { number: '101' });
    const res = await api()
      .post('/api/rooms')
      .set(bearer(token))
      .send({ number: '101', type: 'single', capacity: 1, pricePerNight: 50 });
    expect(res.status).toBe(409);
  });

  it('allows the same room number in different hotels', async () => {
    const a = await registerTenant();
    const b = await registerTenant();
    await createRoom(a.token, { number: '101' });
    await expect(createRoom(b.token, { number: '101' })).resolves.toBeDefined();
  });

  it('validates input and ids', async () => {
    const { token } = await registerTenant();
    const bad = await api().post('/api/rooms').set(bearer(token)).send({ number: '1', type: 'castle', capacity: 0 });
    expect(bad.status).toBe(400);
    expect((await api().get('/api/rooms/not-an-id').set(bearer(token))).status).toBe(400);
    expect((await api().get('/api/rooms/507f1f77bcf86cd799439011').set(bearer(token))).status).toBe(404);
  });

  it('only lets admins and managers change rooms', async () => {
    const { token, tenantId } = await registerTenant();
    const room = await createRoom(token);
    const staff = await createUserSession(tenantId, 'staff');
    const manager = await createUserSession(tenantId, 'manager');

    expect((await api().get('/api/rooms').set(bearer(staff.token))).status).toBe(200);
    expect(
      (await api().post('/api/rooms').set(bearer(staff.token)).send({ number: 'x', type: 'single', capacity: 1, pricePerNight: 1 })).status,
    ).toBe(403);
    expect((await api().patch(`/api/rooms/${room._id}`).set(bearer(staff.token)).send({ capacity: 3 })).status).toBe(403);
    expect((await api().delete(`/api/rooms/${room._id}`).set(bearer(staff.token))).status).toBe(403);
    expect((await api().patch(`/api/rooms/${room._id}`).set(bearer(manager.token)).send({ capacity: 3 })).status).toBe(200);
  });

  it('isolates rooms between hotels', async () => {
    const a = await registerTenant();
    const b = await registerTenant();
    const room = await createRoom(a.token);
    expect((await api().get('/api/rooms').set(bearer(b.token))).body.total).toBe(0);
    expect((await api().get(`/api/rooms/${room._id}`).set(bearer(b.token))).status).toBe(404);
    expect((await api().patch(`/api/rooms/${room._id}`).set(bearer(b.token)).send({ capacity: 9 })).status).toBe(404);
    expect((await api().delete(`/api/rooms/${room._id}`).set(bearer(b.token))).status).toBe(404);
  });

  it('deletes a room only when it has no active bookings', async () => {
    const { token } = await registerTenant();
    const busy = await createRoom(token);
    const free = await createRoom(token);
    await api().post('/api/bookings').set(bearer(token)).send(bookingBody(busy._id));

    expect((await api().delete(`/api/rooms/${busy._id}`).set(bearer(token))).status).toBe(409);
    expect((await api().delete(`/api/rooms/${free._id}`).set(bearer(token))).status).toBe(204);
  });
});

describe('GET /api/rooms/available', () => {
  it('excludes booked, inactive and too-small rooms', async () => {
    const { token } = await registerTenant();
    const booked = await createRoom(token, { number: '101', capacity: 2 });
    await createRoom(token, { number: '102', capacity: 2 });
    await createRoom(token, { number: '103', capacity: 4 });
    await createRoom(token, { number: '104', capacity: 4, isActive: false });
    await api().post('/api/bookings').set(bearer(token)).send(bookingBody(booked._id));

    const numbers = async (query) =>
      (await api().get(`/api/rooms/available?${query}`).set(bearer(token))).body.data.map((r) => r.number).sort();

    expect(await numbers('checkIn=2030-06-11&checkOut=2030-06-12')).toEqual(['102', '103']);
    expect(await numbers('checkIn=2030-06-11&checkOut=2030-06-12&guests=3')).toEqual(['103']);
    // Check-out day is free for a new arrival.
    expect(await numbers('checkIn=2030-06-13&checkOut=2030-06-14')).toEqual(['101', '102', '103']);
  });

  it('validates the dates', async () => {
    const { token } = await registerTenant();
    expect((await api().get('/api/rooms/available').set(bearer(token))).status).toBe(400);
    expect(
      (await api().get('/api/rooms/available?checkIn=2030-06-12&checkOut=2030-06-10').set(bearer(token))).status,
    ).toBe(400);
  });
});
