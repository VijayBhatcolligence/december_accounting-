import { defineConfig } from 'vitest/config';

// Tests run against their OWN database (TEST_DATABASE_URL, default tally_maker_test), which they drop and rebuild.
export default defineConfig({
  test: {
    env: { APPROVALS: 'on', DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://aikyat@localhost:55441/tally_maker_test' },
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
