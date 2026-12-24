import { defineConfig, devices } from '@playwright/test';

// E2E runs against the real Worker on Cloudflare's runtime (wrangler dev), over https so Secure cookies behave like production.
// Build the site first (CI builds with DATA_DIR=tests/fixtures/data). Passwords here are fake test values.
export const E2E_PASSWORD = 'e2e-fake-pass';
const ALL = !!process.env.CI || !!process.env.E2E_ALL; // WebKit/iPhone in CI; locally Chromium only unless E2E_ALL=1

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: 'https://localhost:8788', ignoreHTTPSErrors: true, locale: 'zh-TW', timezoneId: 'Asia/Taipei' },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'pixel', use: { ...devices['Pixel 7'] } },
    ...(ALL ? [
      { name: 'iphone', use: { ...devices['iPhone 14'] } },
      { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
    ] : []),
  ],
  webServer: {
    command: `npx wrangler dev --port 8788 --local-protocol https --var SITE_PASSWORD:${E2E_PASSWORD} --var SESSION_SECRET:e2e-fake-secret-0123456789`,
    url: 'https://localhost:8788/login/',
    ignoreHTTPSErrors: true,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
