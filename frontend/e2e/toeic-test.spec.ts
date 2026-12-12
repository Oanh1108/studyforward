import { expect, test } from '@playwright/test';

// One TOEIC test on the dictation page: one unit for what is typed, controls of one height with a single filled action,
// a visible progress track, and no status on items that were never practised.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `toeic.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Toeic E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [token, user]);
});

test('a test page counts in one unit and fills only the main action', async ({ page }) => {
  await page.goto('/dictation', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^Test 1\b/ }).first().click({ timeout: 20_000 });
  const overview = page.getByRole('region', { name: 'Tổng quan đề' });
  await expect(overview).toContainText('đoạn để chép');

  const items = page.locator('#part-panel li button');
  await expect(items.first()).toContainText(/Câu 1[\s\S]*\d+ đoạn/);
  await expect(page.getByText('Chưa luyện')).toHaveCount(0);

  const tabs = page.getByRole('tablist', { name: 'Phần thi' });
  const kind = page.getByRole('group', { name: 'Kiểu luyện tập TOEIC' });
  const main = page.getByRole('button', { name: /Luyện cả Part 1/ });
  const heights = await Promise.all([tabs, kind, main].map(async (l) => Math.round((await l.boundingBox())!.height)));
  expect(new Set(heights).size).toBe(1);

  const fill = (l: import('@playwright/test').Locator) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
  const brand = await fill(main);
  expect(await fill(tabs.getByRole('tab', { selected: true }))).not.toBe(brand);
  expect(await fill(kind.getByRole('button', { pressed: true }))).not.toBe(brand);

  // the count is said once, in the cards' unit; an empty bar is not drawn
  await expect(page.getByText('Đã luyện 0/6 câu')).toBeVisible();
  await expect(page.getByText(/0\/6|6 mục/)).toHaveCount(1);
  await expect(page.getByRole('progressbar', { name: /Tiến độ Part/ })).toHaveCount(0);
  expect(await fill(tabs)).not.toBe(await fill(tabs.getByRole('tab', { selected: true })));

  // the progress follows the selected part
  await tabs.getByRole('tab', { name: /Part 2/ }).click();
  await expect(page.getByText('Đã luyện 0/25 câu')).toBeVisible();
});

test('the practice screen is one column, keeps writing assistants out and hides the volume behind the speaker', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1536, height: 750 });
  await page.goto('/dictation', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^Test 1\b/ }).first().click({ timeout: 20_000 });
  await page.locator('#part-panel li button').first().click();

  const box = page.locator('#dictation-input');
  await expect(box).toHaveAttribute('data-gramm', 'false');
  await expect(box).toHaveAttribute('data-enable-grammarly', 'false');
  await expect(page.getByLabel('Đoạn 1 trên 4')).toHaveText('Đoạn 1/4');
  await expect(page.locator('html')).toHaveAttribute('data-scroll-behavior', 'smooth');

  const kind = page.getByRole('tablist', { name: 'Chế độ luyện tập' });
  const fill = (l: import('@playwright/test').Locator) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
  const chosen = kind.getByRole('tab', { name: 'Chép chính tả', selected: true });
  expect(await fill(chosen)).not.toBe(await fill(kind));
  expect(await fill(chosen)).not.toBe(await fill(page.getByRole('button', { name: /Kiểm tra/ })));

  const player = (await page.getByRole('slider', { name: 'Vị trí âm thanh' }).boundingBox())!;
  expect((await box.boundingBox())!.y).toBeGreaterThan(player.y + player.height);
  await page.screenshot({ path: testInfo.outputPath('practice.png') });

  const volume = page.getByRole('slider', { name: 'Âm lượng' });
  await expect(volume).toHaveCount(0);
  await page.getByRole('button', { name: /^Âm lượng, đang/ }).click();
  await expect(volume).toBeVisible();
  await page.getByRole('button', { name: /^Tốc độ phát/ }).click();
  await expect(volume).toHaveCount(0); // one popover at a time
});
