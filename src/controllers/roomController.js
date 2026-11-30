import Booking, { BLOCKING_STATUSES } from '../models/Booking.js';
import Room from '../models/Room.js';
import { bookedRoomIds } from '../services/availability.js';
import { withRoomLock } from '../services/roomLock.js';
import { AppError } from '../utils/AppError.js';
import { objectId } from '../validators/common.js';
import {
  availabilitySchema,
  createRoomSchema,
  listRoomsSchema,
  updateRoomSchema,
} from '../validators/room.js';

const findRoom = async (req) => {
  const id = objectId.parse(req.params.id);
  const room = await Room.findOne({ _id: id, tenantId: req.tenantId });
  if (!room) throw new AppError('Room not found', 404);
  return room;
};

export const listRooms = async (req, res) => {
  const { type, isActive, page, limit } = listRoomsSchema.parse(req.query);
  const filter = { tenantId: req.tenantId };
  if (type) filter.type = type;
  if (isActive !== undefined) filter.isActive = isActive;

  const [rooms, total] = await Promise.all([
    Room.find(filter).sort({ number: 1 }).skip((page - 1) * limit).limit(limit),
    Room.countDocuments(filter),
  ]);
  res.json({ success: true, data: rooms, page, limit, total });
};

export const availableRooms = async (req, res) => {
  const { checkIn, checkOut, guests } = availabilitySchema.parse(req.query);
  const booked = await bookedRoomIds(req.tenantId, checkIn, checkOut);
  const rooms = await Room.find({
    tenantId: req.tenantId,
    isActive: true,
    capacity: { $gte: guests },
    _id: { $nin: booked },
  }).sort({ pricePerNight: 1, number: 1 });
  res.json({ success: true, data: rooms });
};

export const getRoom = async (req, res) => {
  res.json({ success: true, data: await findRoom(req) });
};

export const createRoom = async (req, res) => {
  const data = createRoomSchema.parse(req.body);
  const room = await Room.create({ ...data, tenantId: req.tenantId });
  res.status(201).json({ success: true, data: room });
};

export const updateRoom = async (req, res) => {
  const room = await findRoom(req);
  room.set(updateRoomSchema.parse(req.body));
  await room.save();
  res.json({ success: true, data: room });
};

export const deleteRoom = async (req, res) => {
  const room = await findRoom(req);
  // Lock so a booking can't be created between the check and the delete.
  await withRoomLock(room._id, async () => {
    const hasActiveBookings = await Booking.exists({
      tenantId: req.tenantId,
      room: room._id,
      status: { $in: BLOCKING_STATUSES },
    });
    if (hasActiveBookings) {
      throw new AppError('Room has active bookings; deactivate it instead', 409);
    }
    await room.deleteOne();
  });
  res.status(204).end();
};
