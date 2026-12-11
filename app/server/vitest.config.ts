import { defineConfig } from 'vitest/config';

// No database: the tests run our server against the engine's test double (test/fake_engine.ts).
export default defineConfig({
  test: { fileParallelism: false, testTimeout: 30_000 },
});
