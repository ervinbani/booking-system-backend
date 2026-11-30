import { beforeEach, describe, expect, it } from 'vitest';
import { api, bearer, bookingBody, createRoom, createUserSession, registerTenant } from './helpers.js';

let session;
let room;

const book = (overrides) => api().post('/api/bookings').set(bearer(session.token)).send(bookingBody(room._id, overrides));
const patch = (id, body) => api().patch(`/api/bookings/${id}`).set(bearer(session.token)).send(body);
const setStatus = (id, status) => api().patch(`/api/bookings/${id}/status`).set(bearer(session.token)).send({ status });

beforeEach(async () => {
  session = await registerTenant();
  room = await createRoom(session.token, { number: '101', capacity: 2, pricePerNight: 100 });
});

describe('POST /api/bookings', () => {
  it('creates a booking and computes nights and price', async () => {
    const res = await book();
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ nights: 3, pricePerNight: 100, totalPrice: 300, status: 'pending' });
    expect(res.body.data.room.number).toBe('101');
    expect(res.body.data.createdBy).toBe(session.user.id);
  });

  it('rejects overlapping stays and allows back-to-back stays', async () => {
    await book();
    expect((await book({ checkIn: '2030-06-12', checkOut: '2030-06-15' })).status).toBe(409);
    expect((await book({ checkIn: '2030-06-09', checkOut: '2030-06-11' })).status).toBe(409);
    expect((await book({ checkIn: '2030-06-13', checkOut: '2030-06-14' })).status).toBe(201);
    expect((await book({ checkIn: '2030-06-08', checkOut: '2030-06-10' })).status).toBe(201);
  });

  it('rejects too many guests, reversed dates and inactive rooms', async () => {
    expect((await book({ guestCount: 3 })).status).toBe(400);
    expect((await book({ checkIn: '2030-06-13', checkOut: '2030-06-10' })).status).toBe(400);
    expect((await book({ checkIn: '2030-06-10', checkOut: '2030-06-10' })).status).toBe(400);

    await api().patch(`/api/rooms/${room._id}`).set(bearer(session.token)).send({ isActive: false });
    expect((await book()).status).toBe(400);
  });

  it('accepts only one of many simultaneous requests for the same dates', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => book()));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(9);
    const list = await api().get('/api/bookings').set(bearer(session.token));
    expect(list.body.total).toBe(1);
  });

  it('does not let a simultaneous update and create overlap', async () => {
    const existing = (await book({ checkIn: '2030-07-01', checkOut: '2030-07-03' })).body.data;
    const [moved, created] = await Promise.all([
      patch(existing._id, { checkIn: '2030-06-10', checkOut: '2030-06-13' }),
      book(),
    ]);
    // Either request may win, but never both.
    const statuses = [moved.status, created.status];
    expect(statuses.filter((s) => s === 200 || s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(1);
  });

  it('lets staff create bookings', async () => {
    const staff = await createUserSession(session.tenantId, 'staff');
    const res = await api().post('/api/bookings').set(bearer(staff.token)).send(bookingBody(room._id));
    expect(res.status).toBe(201);
  });
});

describe('PATCH /api/bookings/:id', () => {
  it('recomputes the price when dates change', async () => {
    const { body } = await book();
    const res = await patch(body.data._id, { checkOut: '2030-06-12' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ nights: 2, totalPrice: 200 });
  });

  it('reprices when moving to another room', async () => {
    const suite = await createRoom(session.token, { capacity: 4, pricePerNight: 250 });
    const { body } = await book();
    const res = await patch(body.data._id, { roomId: suite._id });
    expect(res.body.data.totalPrice).toBe(750);
  });

  it('keeps the original nightly price if the room price changes later', async () => {
    const { body } = await book();
    await api().patch(`/api/rooms/${room._id}`).set(bearer(session.token)).send({ pricePerNight: 999 });
    const res = await patch(body.data._id, { checkOut: '2030-06-12' });
    expect(res.body.data.totalPrice).toBe(200);
  });

  it('does not count the booking against itself, but rejects overlaps with others', async () => {
    const first = (await book()).body.data;
    const second = (await book({ checkIn: '2030-06-13', checkOut: '2030-06-15' })).body.data;
    expect((await patch(first._id, { checkIn: '2030-06-11' })).status).toBe(200);
    expect((await patch(second._id, { checkIn: '2030-06-12' })).status).toBe(409);
  });

  it('merges guest fields', async () => {
    const { body } = await book();
    const res = await patch(body.data._id, { guest: { phone: '+39 123' } });
    expect(res.body.data.guest).toMatchObject({ firstName: 'Mario', phone: '+39 123' });
  });

  it('rejects edits on cancelled bookings', async () => {
    const { body } = await book();
    await setStatus(body.data._id, 'cancelled');
    expect((await patch(body.data._id, { notes: 'late' })).status).toBe(409);
  });
});

describe('PATCH /api/bookings/:id/status', () => {
  it('follows the allowed lifecycle', async () => {
    const id = (await book()).body.data._id;
    expect((await setStatus(id, 'checked_out')).status).toBe(409);
    expect((await setStatus(id, 'confirmed')).status).toBe(200);
    expect((await setStatus(id, 'checked_in')).status).toBe(200);
    expect((await setStatus(id, 'cancelled')).status).toBe(409);
    expect((await setStatus(id, 'checked_out')).status).toBe(200);
    expect((await setStatus(id, 'confirmed')).status).toBe(409);
  });

  it('frees the room when a booking is cancelled', async () => {
    const id = (await book()).body.data._id;
    await setStatus(id, 'cancelled');
    expect((await book()).status).toBe(201);
  });
});

describe('GET /api/bookings', () => {
  it('filters by status and date range', async () => {
    await book();
    const other = (await book({ checkIn: '2030-07-01', checkOut: '2030-07-03' })).body.data;
    await setStatus(other._id, 'confirmed');

    const list = (q) => api().get(`/api/bookings?${q}`).set(bearer(session.token));
    expect((await list('')).body.total).toBe(2);
    expect((await list('status=confirmed')).body.total).toBe(1);
    expect((await list('from=2030-06-01&to=2030-06-30')).body.total).toBe(1);
    expect((await list(`roomId=${room._id}`)).body.total).toBe(2);
  });

  it('isolates bookings between hotels', async () => {
    const id = (await book()).body.data._id;
    const other = await registerTenant();
    expect((await api().get('/api/bookings').set(bearer(other.token))).body.total).toBe(0);
    expect((await api().get(`/api/bookings/${id}`).set(bearer(other.token))).status).toBe(404);
    expect(
      (await api().post('/api/bookings').set(bearer(other.token)).send(bookingBody(room._id, { checkIn: '2031-01-01', checkOut: '2031-01-02' }))).status,
    ).toBe(404);
  });
});
