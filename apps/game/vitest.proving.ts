import { defineConfig } from 'vitest/config';

/** `pnpm proving`: drives every vehicle on every surface and writes production/qa/evidence/vehicles/proving-results.md. */
export default defineConfig({
  test: { include: ['../../tests/proving/*.report.ts'], globalSetup: ['../../tests/proving/setup.ts'], maxWorkers: 3, testTimeout: 120_000 },
});
