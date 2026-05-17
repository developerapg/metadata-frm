import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright smoke test del happy path MFT.
 * Requiere:
 *   - Postgres con seed aplicado (ver e2e/README.md)
 *   - Variables E2E_PG_* en process.env
 *
 * Por defecto asume backend en :3000 y frontend en :5173 (vite dev).
 * Para que Playwright los arranque automáticamente, descomenta el bloque webServer.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // webServer: [
  //   { command: 'npm --prefix backend run dev', url: 'http://localhost:3000/health', reuseExistingServer: true },
  //   { command: 'npm --prefix frontend run dev', url: 'http://localhost:5173', reuseExistingServer: true },
  // ],
});
