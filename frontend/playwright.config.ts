import { defineConfig, devices } from '@playwright/test';

const real = process.env.VITE_API_MODE === 'real';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: real ? '**/realSession.spec.ts' : '**/*.spec.ts',
  testIgnore: real ? [] : ['**/realSession.spec.ts'],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4175',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev -- --mode e2e --host 127.0.0.1 --port 4175 --strictPort',
    url: 'http://127.0.0.1:4175',
    reuseExistingServer: false,
    timeout: 60000,
    env: {
      VITE_API_MODE: real ? 'real' : 'mock',
    },
  },
});
