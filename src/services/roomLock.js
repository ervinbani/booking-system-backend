import { randomUUID } from 'node:crypto';
import Room from '../models/Room.js';
import { AppError } from '../utils/AppError.js';

// A lock left behind by a crashed request expires after this long.
const LOCK_TTL_MS = 5000;
const MAX_ATTEMPTS = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs fn while holding an exclusive lock on the room, so the availability
// check and the booking write can't interleave with another request for the
// same room. Works on a standalone MongoDB: the lock is a single atomic update.
export const withRoomLock = async (roomId, fn) => {
  const token = randomUUID();

  for (let attempt = 1; ; attempt++) {
    const now = new Date();
    const { modifiedCount } = await Room.updateOne(
      { _id: roomId, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
      { $set: { lockedUntil: new Date(now.getTime() + LOCK_TTL_MS), lockToken: token } },
    );
    if (modifiedCount === 1) break;
    if (attempt >= MAX_ATTEMPTS) throw new AppError('Room is busy, please try again', 503);
    await sleep(20 + Math.random() * 30);
  }

  try {
    return await fn();
  } finally {
    // Only release our own lock, in case it expired and someone else took it.
    await Room.updateOne({ _id: roomId, lockToken: token }, { $unset: { lockedUntil: 1, lockToken: 1 } });
  }
};
