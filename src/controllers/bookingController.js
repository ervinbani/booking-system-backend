import Booking, { STATUS_TRANSITIONS } from '../models/Booking.js';
import Room from '../models/Room.js';
import { countNights, isRoomBooked } from '../services/availability.js';
import { withRoomLock } from '../services/roomLock.js';
import { AppError } from '../utils/AppError.js';
import {
  createBookingSchema,
  listBookingsSchema,
  updateBookingSchema,
  updateStatusSchema,
} from '../validators/booking.js';
import { objectId } from '../validators/common.js';

const ROOM_FIELDS = 'number type capacity pricePerNight';
const EDITABLE_STATUSES = ['pending', 'confirmed'];

const findBooking = async (req) => {
  const id = objectId.parse(req.params.id);
  const booking = await Booking.findOne({ _id: id, tenantId: req.tenantId });
  if (!booking) throw new AppError('Booking not found', 404);
  return booking;
};

const loadBookableRoom = async (tenantId, roomId, guestCount) => {
  const room = await Room.findOne({ _id: roomId, tenantId });
  if (!room) throw new AppError('Room not found', 404);
  if (!room.isActive) throw new AppError('Room is not active', 400);
  if (guestCount > room.capacity) {
    throw new AppError(`Room capacity is ${room.capacity} guests`, 400);
  }
  return room;
};

const ensureAvailable = async (params) => {
  if (await isRoomBooked(params)) {
    throw new AppError('Room is not available for the selected dates', 409);
  }
};

export const listBookings = async (req, res) => {
  const { status, roomId, from, to, page, limit } = listBookingsSchema.parse(req.query);
  const filter = { tenantId: req.tenantId };
  if (status) filter.status = status;
  if (roomId) filter.room = roomId;
  // Bookings whose stay overlaps the [from, to) range.
  if (to) filter.checkIn = { $lt: to };
  if (from) filter.checkOut = { $gt: from };

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('room', ROOM_FIELDS)
      .sort({ checkIn: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);
  res.json({ success: true, data: bookings, page, limit, total });
};

export const getBooking = async (req, res) => {
  const booking = await findBooking(req);
  await booking.populate('room', ROOM_FIELDS);
  res.json({ success: true, data: booking });
};

export const createBooking = async (req, res) => {
  const data = createBookingSchema.parse(req.body);
  const room = await loadBookableRoom(req.tenantId, data.roomId, data.guestCount);
  const nights = countNights(data.checkIn, data.checkOut);

  const booking = await withRoomLock(room._id, async () => {
    await ensureAvailable({
      tenantId: req.tenantId,
      roomId: room._id,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
    });
    return Booking.create({
      tenantId: req.tenantId,
      room: room._id,
      guest: data.guest,
      guestCount: data.guestCount,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      nights,
      pricePerNight: room.pricePerNight,
      totalPrice: nights * room.pricePerNight,
      status: data.status,
      notes: data.notes,
      createdBy: req.user._id,
    });
  });
  await booking.populate('room', ROOM_FIELDS);
  res.status(201).json({ success: true, data: booking });
};

export const updateBooking = async (req, res) => {
  const booking = await findBooking(req);
  if (!EDITABLE_STATUSES.includes(booking.status)) {
    throw new AppError(`A ${booking.status} booking cannot be modified`, 409);
  }
  const data = updateBookingSchema.parse(req.body);

  const roomId = data.roomId ?? booking.room;
  const checkIn = data.checkIn ?? booking.checkIn;
  const checkOut = data.checkOut ?? booking.checkOut;
  const guestCount = data.guestCount ?? booking.guestCount;
  if (checkOut <= checkIn) throw new AppError('checkOut must be after checkIn', 400);

  const stayChanged =
    data.roomId !== undefined ||
    data.checkIn !== undefined ||
    data.checkOut !== undefined ||
    data.guestCount !== undefined;

  let lockRoomId;
  if (stayChanged) {
    const room = await loadBookableRoom(req.tenantId, roomId, guestCount);
    lockRoomId = room._id;
    const roomChanged = !room._id.equals(booking.room);
    const pricePerNight = roomChanged ? room.pricePerNight : booking.pricePerNight;
    const nights = countNights(checkIn, checkOut);
    booking.set({
      room: room._id,
      checkIn,
      checkOut,
      guestCount,
      nights,
      pricePerNight,
      totalPrice: nights * pricePerNight,
    });
  }

  if (data.guest) booking.set({ guest: { ...booking.guest.toObject(), ...data.guest } });
  if (data.notes !== undefined) booking.notes = data.notes;

  if (lockRoomId) {
    await withRoomLock(lockRoomId, async () => {
      await ensureAvailable({
        tenantId: req.tenantId,
        roomId: lockRoomId,
        checkIn,
        checkOut,
        excludeBookingId: booking._id,
      });
      await booking.save();
    });
  } else {
    await booking.save();
  }
  await booking.populate('room', ROOM_FIELDS);
  res.json({ success: true, data: booking });
};

export const updateBookingStatus = async (req, res) => {
  const { status } = updateStatusSchema.parse(req.body);
  const booking = await findBooking(req);
  if (!STATUS_TRANSITIONS[booking.status].includes(status)) {
    throw new AppError(`Cannot change status from ${booking.status} to ${status}`, 409);
  }
  booking.status = status;
  await booking.save();
  res.json({ success: true, data: booking });
};
