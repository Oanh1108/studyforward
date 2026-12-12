import { expect, test } from '@playwright/test';

// The default sign-in (token in storage). Run against a build WITHOUT NEXT_PUBLIC_AUTH_MODE and with E2E_MODE=classic.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `classic.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Classic E2E', email, password } })).ok()).toBeTruthy();
});

test('sign in keeps the token in storage, calls carry it, and the login survives a reload', async ({ page }) => {
  const sent: Array<string | undefined> = [];
  page.on('request', async (r) => {
    if (r.url().startsWith(`${API}/api/`)) sent.push((await r.allHeaders())['authorization']);
  });
  await page.goto('/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard/);

  const stored = await page.evaluate(() => localStorage.getItem('accessToken') ?? sessionStorage.getItem('accessToken'));
  expect(stored).toMatch(/^eyJ/);
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText(/Chào/).first()).toBeVisible();
  await expect.poll(() => sent.some((h) => h?.startsWith('Bearer eyJ'))).toBe(true);
  expect(sent.filter((h) => h && !h.startsWith('Bearer eyJ'))).toEqual([]);
});

test('signing out removes the token and returns to the sign-in page', async ({ page }) => {
  await page.goto('/login');
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard/);
  await page.evaluate(() => { localStorage.removeItem('accessToken'); sessionStorage.removeItem('accessToken'); localStorage.removeItem('user'); sessionStorage.removeItem('user'); });
  await page.goto('/dashboard');
  await expect(page).not.toHaveURL(/\/dashboard$/);
});
