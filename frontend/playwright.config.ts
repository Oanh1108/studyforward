import { defineConfig, devices } from '@playwright/test';

const PORT = 3123;

// Runs the landing-page tests in the three browser engines (Chromium, Firefox, WebKit = Safari's engine) and in two
// phone-sized profiles. These are engine and viewport emulations, not real devices.
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'phone-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'phone-safari', use: { ...devices['iPhone 14'] } },
  ],
});
