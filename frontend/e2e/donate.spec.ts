import { expect, test } from '@playwright/test';

// The donate dialog: from the sidebar on a computer, from the profile page on a phone.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const headers = { Origin: 'http://localhost:3124' };

test('the donate button shows the QR code and copies the account number', async ({ page, request }) => {
  const email = `donate.${Date.now()}@example.test`;
  const password = 'Passw0rd!Test1';
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Donor', email, password }, headers })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers })).json();
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [body.accessToken, JSON.stringify(body.user)]);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  const donate = page.getByRole('button', { name: 'Ủng hộ', exact: true });
  await expect(donate).toBeVisible();
  await donate.click();
  const dialog = page.getByRole('dialog', { name: 'Ủng hộ StudyForward' });
  await expect(dialog).toContainText('2291 0082 004');
  await expect(dialog.getByRole('img', { name: /Mã QR/ })).toHaveJSProperty('naturalWidth', 680);
  await dialog.getByRole('button', { name: 'Sao chép' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('22910082004');
  // everything fits without scrolling
  expect(await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: test.info().outputPath('desk.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/profile', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Ủng hộ StudyForward/ }).click();
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: test.info().outputPath('phone.png'), animations: 'disabled' });
});
