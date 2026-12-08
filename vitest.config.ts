import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Resolve the `@/*` alias the same way tsconfig.json does, so tests can import app
// modules (route handlers, lib) by the path the app itself uses. tsconfig is the
// SSOT for the mapping; this mirrors it for the test runner rather than inventing
// a second convention.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // The laptop is also the forge: under its load, rendering images (sharp, satori) and starting
    // an in-memory Postgres take longer than vitest's 5 s / 10 s defaults, and a slow run is not a
    // broken one. Release #281 failed on exactly these (2026-12-08).
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
