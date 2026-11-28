import { defineConfig } from 'vitest/config';

/**
 * The computer v computer harness in `tests/sim/`, run with `npm run sim`.
 * Kept apart from `npm test` (which only runs `tests/**\/*.test.ts`) and from
 * the end-to-end tests.
 */
export default defineConfig({
  test: {
    include: ['tests/sim/**/*.sim.ts'],
    environment: 'node',
    // Print the report as it is, not under Vitest's "stdout" heading.
    disableConsoleIntercept: true,
    testTimeout: 600_000,
  },
});
