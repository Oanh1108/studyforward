import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// Opens the main pages signed in and checks each renders without a crash or a script error. With E2E_SNAPSHOT_DIR set it
// also saves what each page shows, so a refactor can be compared with how the pages looked before it (diff the folders).
// Needs a classic-mode build and the scratch backend (see playwright.auth.config.ts).
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `smoke.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';

const ROUTES = [
  '/dashboard',
  '/listening',
  '/listening/part/1?year=2024',
  '/listening/part/2?year=2024',
  '/listening/part/3?year=2024',
  '/listening/part/4?year=2024',
  '/vocabulary',
  '/vocabulary/study-config',
  '/vocabulary/study',
  '/vocabulary/review',
  '/vocabulary/srs',
  '/study-board',
  '/flights',
  '/farm',
  '/analytics',
  '/notes',
  '/todos',
  '/courses',
  '/paths',
  '/speaking',
  '/communication',
  '/dictation',
  '/leaderboard',
  '/profile',
  '/placement-test',
];

let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Smoke E2E', email, password } })).ok()).toBeTruthy();
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } });
  const body = await login.json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

/** Text that changes between runs (clock, dates, counters that tick) is blanked so two runs can be compared. */
const steady = (text: string) =>
  text
    .replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##')
    .replace(/\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/g, '##/##/####')
    .replace(/\.e2e\.\d+@/g, '.e2e.N@')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

async function open(page: Page, route: string) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    // a missing resource or a blocked outside request is not a script fault
    if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon|Refused to|CORS|youtube|ERR_BLOCKED|Permissions policy/i.test(m.text())) problems.push(`console: ${m.text().slice(0, 200)}`);
  });
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(800);
  return problems;
}

for (const route of ROUTES) {
  test(`opens ${route}`, async ({ page }) => {
    const problems = await open(page, route);
    const body = await page.locator('body').innerText();
    expect(body, 'page crashed').not.toMatch(/Application error|Something went wrong|Unhandled Runtime Error/i);
    expect(body.trim().length, 'page is empty').toBeGreaterThan(20);
    expect(problems, problems.join('\n')).toEqual([]);

    const dir = process.env.E2E_SNAPSHOT_DIR;
    if (dir) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${route.replace(/[^\w]+/g, '_')}.txt`), steady(body));
    }
  });
}
