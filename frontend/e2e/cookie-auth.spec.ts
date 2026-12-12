import { expect, test, type Page } from '@playwright/test';

test.skip(process.env.E2E_MODE === 'classic', 'cookie-mode build only');

const API = process.env.E2E_API ?? 'http://localhost:3999';
// Where the page itself sends API calls: the backend directly, or this site when it forwards /api/* (E2E_PROXY=1).
const PAGE_API = process.env.E2E_PROXY ? 'http://localhost:3124' : API;
const email = `cookie.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';

async function signIn(page: Page, remember: boolean) {
  await page.goto('/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  const box = page.getByLabel(/ghi nhớ|remember/i);
  if (await box.count()) await (remember ? box.check() : box.uncheck());
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard/);
}

test.beforeAll(async ({ request }) => {
  const res = await request.post(`${API}/api/auth/register`, { data: { name: 'Cookie E2E', email, password } });
  expect(res.ok()).toBeTruthy();
});

test('signing in keeps no token in the page, and the login survives a reload', async ({ page, context }) => {
  await signIn(page, true);

  const stored = await page.evaluate(() => ({ token: localStorage.getItem('accessToken') ?? sessionStorage.getItem('accessToken'), user: localStorage.getItem('user') ?? sessionStorage.getItem('user'), visibleCookie: document.cookie }));
  expect(stored.token).toBeNull();
  expect(stored.user).toContain(email);
  expect(stored.visibleCookie).not.toContain('accessToken'); // httpOnly: scripts cannot see it

  const cookie = (await context.cookies(API)).find((c) => c.name === 'accessToken');
  expect(cookie?.httpOnly).toBe(true);

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText(/Chào/).first()).toBeVisible();
});

test('API calls go out without an Authorization header and are answered because of the cookie', async ({ page }) => {
  await signIn(page, true);
  const sent: Array<string | undefined> = [];
  // allHeaders(), not headers(): the latter hides Authorization, which would make this check pass for nothing
  page.on('request', async (r) => {
    if (r.url().startsWith(`${PAGE_API}/api/`)) sent.push((await r.allHeaders())['authorization']);
  });
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  expect(sent.filter(Boolean)).toEqual([]);
});

test('signing out ends the session', async ({ page, context }) => {
  await signIn(page, true);
  await page.evaluate(async (api) => {
    await fetch(`${api}/api/auth/logout`, { method: 'POST' });
  }, PAGE_API);
  expect((await context.cookies(API)).find((c) => c.name === 'accessToken')).toBeUndefined();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/dashboard');
  await expect(page).not.toHaveURL(/\/dashboard$/);
});

test('a login an older version kept in storage is moved into the cookie and removed from storage', async ({ page, context, request }) => {
  // like a browser, say where the request comes from (the server refuses cookie-carrying changes that do not)
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } });
  expect(login.ok()).toBeTruthy();
  const { accessToken, user } = await login.json();
  // present before the page starts, as it would be for someone who signed in with the older version
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); } }, [accessToken, JSON.stringify(user)]);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/dashboard/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
  expect((await context.cookies(API)).some((c) => c.name === 'accessToken')).toBe(true);
});
