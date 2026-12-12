import { expect, test } from '@playwright/test';

// The focus hub: a met goal says so (not "56/25"), no card is stamped "Mới", every card shows its suggested length with the
// learner's own minutes as a separate line, the place studied in last stands out, and the page ends clear of the chat button.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `hub.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Hub E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
  const log = (mode: string, minutes: number) =>
    request.post(`${API}/api/focus`, {
      headers: { Authorization: `Bearer ${token}`, Origin: ORIGIN },
      data: { mode, departure: 'A', destination: 'B', targetMinutes: 25, actualMinutes: minutes, status: 'completed' },
    });
  expect((await log('flight', 30)).ok()).toBeTruthy();
  expect((await log('cafe', 25)).ok()).toBeTruthy(); // the newest: the place studied in last
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
});

test('a met goal, one highlighted card, honest card footers and no "Mới" stamps', async ({ page }) => {
  await page.goto('/flights', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Sân chơi tập trung' })).toBeVisible();

  const goal = page.getByTestId('goal-label');
  await expect(goal).toContainText('Đạt mục tiêu', { timeout: 15_000 });
  await expect(goal).toContainText('vượt');
  await expect(goal).not.toContainText('/');

  await expect(page.getByText('Mới', { exact: true })).toHaveCount(0);

  // exactly one card is marked as the last place used, and it is the café
  await expect(page.getByTestId('last-used')).toHaveCount(1);
  const cafe = page.locator('article', { hasText: 'Quán cà phê' });
  await expect(cafe.getByTestId('last-used')).toBeVisible();
  await expect(cafe).toContainText('Đã học 25 phút');
  await expect(cafe).toContainText('Gợi ý 15–45 phút'); // the suggestion is labelled, and stays beside the learner's own minutes
  // a place never tried shows only the suggestion
  const library = page.locator('article', { hasText: 'Thư viện đêm' });
  await expect(library).toContainText('Gợi ý 45–90 phút');
  await expect(library).not.toContainText('Đã học');
});

test('the layout: the goal bar uses the room it has and the five buttons share one bottom edge', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/flights', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('goal-label')).toContainText('Đạt mục tiêu', { timeout: 15_000 });

  const section = (await page.getByRole('region', { name: 'Thống kê tập trung' }).boundingBox())!;
  const bar = (await page.getByRole('progressbar', { name: /mục tiêu tập trung/ }).boundingBox())!;
  expect(bar.x + bar.width).toBeGreaterThan(section.x + section.width - 60); // reaches the end of the white bar, no empty right side

  const buttons = await page.locator('article').getByRole('button', { name: /Vào học|Tiếp tục/ }).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().bottom)));
  expect(buttons).toHaveLength(5);
  expect(new Set(buttons).size).toBe(1);
});

test('the last rows can be scrolled clear of the chat button', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/flights', { waitUntil: 'domcontentloaded' });
  const last = page.getByRole('region', { name: 'Những lần học gần đây' }).locator('li').last();
  await expect(last).toBeVisible({ timeout: 15_000 });
  await last.scrollIntoViewIfNeeded();
  await page.evaluate(() => { document.querySelectorAll('*').forEach((el) => { if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight; }); window.scrollTo(0, document.body.scrollHeight); });
  const fab = await page.getByRole('button', { name: 'Mở chat với gia sư AI' }).boundingBox();
  const row = await last.boundingBox();
  expect(fab && row).toBeTruthy();
  const overlaps = row!.y + row!.height > fab!.y && row!.y < fab!.y + fab!.height && row!.x + row!.width > fab!.x;
  expect(overlaps).toBe(false);
});
