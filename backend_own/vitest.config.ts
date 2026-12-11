import { defineConfig } from 'vitest/config';

// Tests run against their OWN database (TEST_DATABASE_URL, default tally_own_test), which they drop and rebuild.
export default defineConfig({
  test: {
    env: { APPROVALS: 'on', DEMO: 'on', DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://aikyat@localhost:55441/tally_own_test' },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000, // setups reset whole schemas (companies: 3 databases) instead of dropping databases
  },
});
