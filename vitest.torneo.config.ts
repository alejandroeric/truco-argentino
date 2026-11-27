/// <reference types="vitest/config" />
// Torneos IA contra IA: lentos, se corren aparte con `npm run test:torneo`.
import { defineConfig } from 'vite';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.torneo.ts'],
    testTimeout: 3_600_000,
  },
});
