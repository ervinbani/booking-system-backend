import Booking, { BLOCKING_STATUSES } from '../models/Booking.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const countNights = (checkIn, checkOut) => Math.round((checkOut - checkIn) / DAY_MS);

// Two stays overlap when one starts before the other ends.
// Check-out day is free for a new check-in.
const overlapFilter = (checkIn, checkOut) => ({
  status: { $in: BLOCKING_STATUSES },
  checkIn: { $lt: checkOut },
  checkOut: { $gt: checkIn },
});

export const isRoomBooked = async ({ tenantId, roomId, checkIn, checkOut, excludeBookingId }) => {
  const found = await Booking.exists({
    tenantId,
    room: roomId,
    ...overlapFilter(checkIn, checkOut),
    ...(excludeBookingId && { _id: { $ne: excludeBookingId } }),
  });
  return Boolean(found);
};

export const bookedRoomIds = (tenantId, checkIn, checkOut) =>
  Booking.distinct('room', { tenantId, ...overlapFilter(checkIn, checkOut) });
