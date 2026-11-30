import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll } from 'vitest';

// Each test file gets its own throwaway database, so files can run in
// parallel without wiping each other's data. Must run before
// src/config/env.js is imported: dotenv never overrides variables already set.
const server = new URL(process.env.MONGODB_TEST_URI || 'mongodb://localhost:27017');
server.pathname = `/booking-system-${randomUUID().slice(0, 8)}-test`;
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = server.toString();

const { default: mongoose } = await import('mongoose');
const { connectDB } = await import('../src/config/db.js');
// Register every model so their indexes are created.
await import('../src/models/Tenant.js');
await import('../src/models/User.js');
await import('../src/models/Room.js');
await import('../src/models/Booking.js');
await import('../src/models/RefreshToken.js');

beforeAll(async () => {
  await connectDB();
  // Tests wipe and drop the database, so refuse anything that isn't a test DB.
  if (!mongoose.connection.name.endsWith('-test')) {
    throw new Error(`Refusing to run tests on database "${mongoose.connection.name}"`);
  }
  await mongoose.connection.syncIndexes();
});

afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  if (mongoose.connection.name?.endsWith('-test')) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
