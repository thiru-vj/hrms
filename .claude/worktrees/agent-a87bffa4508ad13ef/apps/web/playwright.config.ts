import { defineConfig, devices } from '@playwright/test';

const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

/**
 * E2E runs against a production build in demo mode (no backend needed).
 * `test:e2e` depends on `build` in turbo.json, so `next start` serves that build.
 * Browsers are not downloaded by any script: run `pnpm exec playwright install chromium` once.
 */
export default defineConfig({
  testDir: './e2e/specs',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  ...(isCI ? { workers: 1 } : {}),
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'corepack pnpm start',
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
