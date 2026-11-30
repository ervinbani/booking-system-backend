import mongoose from 'mongoose';

export const ROOM_TYPES = ['single', 'double', 'twin', 'suite', 'family'];

const roomSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true,
  },
  number: {
    type: String,
    required: [true, 'Room number is required'],
    trim: true,
  },
  type: {
    type: String,
    enum: ROOM_TYPES,
    required: true,
  },
  capacity: {
    type: Number,
    required: true,
    min: 1,
  },
  pricePerNight: {
    type: Number,
    required: true,
    min: 0,
  },
  floor: Number,
  description: {
    type: String,
    trim: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  // Internal booking lock, see services/roomLock.js.
  lockedUntil: { type: Date, select: false },
  lockToken: { type: String, select: false },
}, { timestamps: true });

roomSchema.index({ tenantId: 1, number: 1 }, { unique: true });

export default mongoose.model('Room', roomSchema);
