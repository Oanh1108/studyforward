import { expect, test } from '@playwright/test';

// The folder page of "Từ vựng của tôi": folders are on the first screen with no counts or dates, an empty one
// asks for words instead of offering to study, and only one action is filled.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `vhome.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Folder E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
  const headers = { Authorization: `Bearer ${token}`, Origin: ORIGIN };
  const full = await (await request.post(`${API}/api/vocabulary/folders`, { headers, data: { name: 'Có từ', language: 'en' } })).json();
  expect((await request.post(`${API}/api/vocabulary/folders`, { headers, data: { name: 'Còn trống', language: 'en' } })).ok()).toBeTruthy();
  const word = await request.post(`${API}/api/vocabulary/my-words`, { headers, data: { word: 'apple', meaning: 'quả táo', language: 'en', folderId: full.id } });
  expect(word.ok(), await word.text()).toBeTruthy();
});

test('folders sit on the first screen without counts and with one filled action', async ({ page }, testInfo) => {
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [token, user]);
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/vocabulary', { waitUntil: 'domcontentloaded' });

  const full = page.getByRole('listitem').filter({ hasText: 'Có từ' });
  const empty = page.getByRole('listitem').filter({ hasText: 'Còn trống' });
  await expect(full).toContainText('Vào học ngay', { timeout: 20_000 });
  await expect(full).not.toContainText('Cập nhật');
  await expect(page.getByText(/\d+ thư mục/)).toHaveCount(0);
  await expect(empty).toContainText('Thêm từ');
  await expect(empty).not.toContainText('Vào học ngay');
  await expect(empty).toBeInViewport({ ratio: 1 });

  const fill = (name: string) => page.getByRole('button', { name, exact: true }).evaluate((el) => getComputedStyle(el).backgroundColor);
  // the button fades from filled to outlined once the words arrive
  await expect.poll(() => fill('Tạo thư mục')).toBe(await fill('Nhập Excel'));
  expect(await fill('Học từ vựng')).not.toBe(await fill('Nhập Excel'));
  // an empty folder's action is an outline, not a filled chip
  const look = (l: import('@playwright/test').Locator) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await look(empty.getByText('Thêm từ', { exact: true }))).toBe('rgba(0, 0, 0, 0)');
  expect(await look(full.getByText('Vào học ngay', { exact: true }))).not.toBe('rgba(0, 0, 0, 0)');
  await page.screenshot({ path: testInfo.outputPath('folders.png'), animations: 'disabled' });
});
