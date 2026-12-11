import { defineConfig } from 'vitest/config';

// Each test file boots an in-memory PGlite (WASM); under parallel load the first test needs more than 5 s.
export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 30_000 } });
