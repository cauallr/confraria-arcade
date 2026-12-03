import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e', fullyParallel: true, forbidOnly: !!process.env.CI,
  globalSetup: './tests/e2e/setup.ts',
  metadata: { production: false },
  retries: process.env.CI ? 1 : 0, ...(process.env.CI ? { workers: 2 } : {}),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-landscape', use: { ...devices['Pixel 7 landscape'], defaultBrowserType: 'chromium' } },
  ],
});
