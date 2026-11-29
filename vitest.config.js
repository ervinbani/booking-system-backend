import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Gives each test file its own temporary MongoDB database.
    setupFiles: ['./tests/setup.js'],
    testTimeout: 15000,
    hookTimeout: 30000,
  },
});
