import { defineConfig, devices } from '@playwright/test';
import { FRONTEND_URL, API_ROOT } from './tests/e2e/support/accounts';

/**
 * E2E suite for the 7-role campus system.
 * Runs against the real local FastAPI backend + MySQL dev database and the Vite dev server.
 * No API mocking: cross-role state changes are verified end to end.
 *
 * Project graph: auth (UI login per role) -> seed (reset shared state) -> desktop / mobile.
 * Workers are pinned to 1 because the suites share one seeded database and mutate it.
 */
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './test-results',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' },
  },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: FRONTEND_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'venv\\Scripts\\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000',
      cwd: '../backend',
      // The suite loads pages far faster than a person; raise only the ordinary per-user API
      // budget for this run (the strict login/register tier is unchanged). When reusing a backend
      // you started yourself, start it with the same variable.
      env: { RATE_LIMIT_STANDARD_MAX: '5000' },
      url: `${API_ROOT}/gate-pass/policy`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run dev',
      url: FRONTEND_URL,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
  projects: [
    // Traces are off here so the typed password never lands in a trace file.
    { name: 'auth', testMatch: /auth\.setup\.ts/, use: { trace: 'off' } },
    { name: 'seed', testMatch: /seed\.ts/, dependencies: ['auth'] },
    {
      name: 'desktop',
      dependencies: ['seed'],
      testMatch: /.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      dependencies: ['seed'],
      // Workflows and the API-level RBAC matrix are viewport independent and mutate shared
      // state, so mobile runs the per-role UI specs and the visual/overflow checks only.
      testMatch: /(roles|visual|campus-pulse)\.spec\.ts/,
      use: {
        ...devices['Pixel 7'],
        browserName: 'chromium',
        viewport: { width: 375, height: 812 },
      },
    },
  ],
});
