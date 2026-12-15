import { expect, test } from '@playwright/test';

// The folder page of "Từ vựng của tôi": the totals and each folder's words, date and progress are on the first screen,
// an empty folder asks for words instead of offering to study, and studying is the one loud action.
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

test('folders sit on the first screen with their words and one loud action', async ({ page }, testInfo) => {
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [token, user]);
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/vocabulary', { waitUntil: 'domcontentloaded' });

  const full = page.getByRole('listitem').filter({ hasText: 'Có từ' });
  const empty = page.getByRole('listitem').filter({ hasText: 'Còn trống' });
  await expect(full).toContainText('Vào học ngay', { timeout: 20_000 });
  await expect(full).toContainText('1 từ');
  await expect(full).toContainText(/Cập nhật \d{2}\/\d{2}\/\d{4}/);
  await expect(full.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  // nothing to have learnt yet, so no bar
  await expect(empty.getByRole('progressbar')).toHaveCount(0);
  await expect(page.locator('header').filter({ hasText: 'Từ vựng của tôi' })).toContainText(/2\s*thư mục/);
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

test('the banner takes the learner\'s own picture from a link, keeps it, and gives it back', async ({ page }, testInfo) => {
  // the pictures are served by the test itself: nothing is fetched from outside
  await page.route('https://pictures.example.test/**', (route) =>
    route.request().url().endsWith('/ok.jpg') ? route.fulfill({ path: 'public/hero-ui.jpg', contentType: 'image/jpeg' }) : route.fulfill({ status: 404 }),
  );
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [token, user]);
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/vocabulary', { waitUntil: 'domcontentloaded' });
  const banner = page.locator('header').filter({ hasText: 'Từ vựng của tôi' });
  const picture = banner.getByTestId('vocab-banner');
  const form = banner.getByRole('form', { name: 'Đổi ảnh banner' });
  const height = async () => (await banner.boundingBox())!.height;
  await expect(banner).toContainText('thư mục');
  const before = await height();

  await banner.getByRole('button', { name: 'Đổi ảnh' }).click();
  await form.getByLabel('Link ảnh banner').fill('https://pictures.example.test/missing.jpg');
  await form.getByRole('button', { name: 'Dùng ảnh này' }).click();
  await expect(form.getByRole('alert')).toContainText('không mở được ảnh');
  await expect(picture).toHaveCount(0);

  await form.getByLabel('Link ảnh banner').fill('https://pictures.example.test/ok.jpg');
  await form.getByRole('button', { name: 'Dùng ảnh này' }).click();
  await expect(picture).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(picture).toHaveAttribute('src', 'https://pictures.example.test/ok.jpg');
  await expect(banner.getByRole('button', { name: 'Học từ vựng' })).toBeVisible();
  // a tall picture does not push the folders down
  expect(await height()).toBeLessThanOrEqual(before + 1);
  await page.screenshot({ path: testInfo.outputPath('banner.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.screenshot({ path: testInfo.outputPath('banner-phone.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 1536, height: 704 });

  await banner.getByRole('button', { name: 'Bỏ ảnh' }).click();
  await expect(picture).toHaveCount(0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(banner).toContainText('thư mục');
  await expect(picture).toHaveCount(0);
});
