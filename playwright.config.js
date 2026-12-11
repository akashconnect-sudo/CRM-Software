import { defineConfig, devices } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const reports = path.join(root, 'reports');
const e2ePort = process.env.E2E_PORT || '5174';
const apiPort = process.env.E2E_API_PORT || '5001';
const baseURL = process.env.E2E_BASE_URL || `http://127.0.0.1:${e2ePort}`;

/**
 * E2E against throwaway test DB (pexbit_crm_test) + Vite on 5174.
 * API listens on 5001 with AUTH OTP off so sign-in is password-only.
 */
export default defineConfig({
  testDir: path.join(root, 'e2e'),
  globalSetup: path.join(root, 'e2e', 'global-setup.js'),
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [
    ['list'],
    ['junit', { outputFile: path.join(reports, 'junit/e2e.xml') }],
    ['html', { outputFolder: path.join(reports, 'playwright-html'), open: 'never' }],
  ],
  outputDir: path.join(reports, 'playwright-artifacts'),
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
      },
    },
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 7'],
        channel: 'chrome',
      },
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    {
      command: 'node src/index.js',
      cwd: path.join(root, 'backend'),
      url: `http://127.0.0.1:${apiPort}/api/health`,
      // Prefer a fresh test API so .env.test + code changes always load.
      reuseExistingServer: process.env.E2E_REUSE === '1',
      timeout: 120_000,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        LOAD_ENV_TEST: '1',
        PORT: String(apiPort),
      },
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${e2ePort} --strictPort`,
      cwd: path.join(root, 'frontend'),
      url: baseURL,
      reuseExistingServer: process.env.E2E_REUSE === '1',
      timeout: 120_000,
      env: {
        ...process.env,
        VITE_API_URL: `http://127.0.0.1:${apiPort}/api`,
      },
    },
  ],
});
