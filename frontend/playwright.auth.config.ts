import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Browser tests of sign-in. They need a backend on :3999 (its own scratch database, AUTH_RATE_LIMIT=1000,
// ALLOWED_ORIGINS=http://localhost:3124) and a build made for the mode under test.
// Classic mode (the default): build without NEXT_PUBLIC_AUTH_MODE and run with E2E_MODE=classic.
// Cookie mode:
//   NEXT_PUBLIC_AUTH_MODE=cookie NEXT_PUBLIC_API_URL=http://localhost:3999 NEXT_DIST_DIR=.next-e2e npx next build
//   npx playwright test -c playwright.auth.config.ts
const PORT = 3124;

export default defineConfig({
  testDir: './e2e',
  testMatch: /(cookie-auth|classic-auth|pages-smoke|listening-part2|vocab-study|vocab-list|vocab-import|farm|focus-link|chat-call|study-room|study-group|study-board|focus-hub|dictation-library|toeic-test|vocab-home|speaking-guide|tutor-chat|courses|messages|donate|course-switch)\.spec\.ts/,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { NEXT_DIST_DIR: '.next-e2e' },
  },
  // A fake microphone that plays one short loud sound and then silence (for the call with the chat tutor), and no permission prompt.
  projects: [{
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('e2e/fixtures/speech-then-silence.wav')}%noloop`] },
    },
  }],
});
