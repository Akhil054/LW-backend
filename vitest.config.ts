import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Each test file builds its own in-memory PGlite database, so files stay independent.
    testTimeout: 20_000,
  },
});
