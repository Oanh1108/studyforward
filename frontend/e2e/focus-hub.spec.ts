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

  // the big card is the last place used, and it is the café
  await expect(page.getByTestId('last-used')).toHaveCount(1);
  const hero = page.locator('article').first();
  await expect(hero.getByTestId('last-used')).toBeVisible();
  await expect(hero).toContainText('Quán cà phê');
  await expect(hero).toContainText('Đã học 25 phút');
  await expect(hero).toContainText('Gợi ý 15–45 phút');
  // the small cards say what each place suits
  await expect(page.locator('article', { hasText: 'Thư viện đêm' })).toContainText('Hợp phiên 45–90 phút');
});

test('the layout: one big card, then four equal ones side by side', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/flights', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('goal-label')).toContainText('Đạt mục tiêu', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^(Vào học|Tiếp tục):/ })).toHaveCount(5);
  const boxes = await page.locator('article').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) })));
  expect(boxes).toHaveLength(5);
  const [big, ...small] = boxes;
  expect(new Set(small.map((b) => `${b.y} ${b.w} ${b.h}`)).size).toBe(1);
  expect(big.w).toBeGreaterThan(small[0].w * 3);
});

test('the last rows can be scrolled clear of the chat button', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/flights', { waitUntil: 'domcontentloaded' });
  const log = page.getByRole('region', { name: 'Những lần học gần đây' });
  const toggle = page.getByRole('button', { name: 'Nhật ký học gần đây' });
  // closed until asked for from the header, and closes again
  await expect(toggle).toHaveAttribute('aria-expanded', 'false', { timeout: 15_000 });
  await expect(log.locator('li')).toHaveCount(0);
  await toggle.click();
  await expect(log.locator('li')).toHaveCount(2);
  await toggle.click();
  await expect(log.locator('li')).toHaveCount(0);
  await toggle.click();
  await expect(log.getByRole('heading', { name: 'Hôm nay · 50 phút' })).toBeVisible();
  await expect(log.getByRole('img', { name: 'Học xong' })).toHaveCount(2);
  await expect(log).not.toContainText('→'); // the made-up route is gone
  const last = log.locator('li').last();
  await expect(last).toBeVisible();
  // one study day takes the whole card
  expect((await last.boundingBox())!.width).toBeGreaterThan((await log.boundingBox())!.width - 60);
  await page.screenshot({ path: test.info().outputPath('log.png'), animations: 'disabled' });
  await last.scrollIntoViewIfNeeded();
  await page.evaluate(() => { document.querySelectorAll('*').forEach((el) => { if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight; }); window.scrollTo(0, document.body.scrollHeight); });
  const fab = page.getByRole('button', { name: 'Mở chat với gia sư AI' });
  // polled: the page scrolls smoothly, so the first measurement can catch it halfway
  await expect.poll(async () => {
    const [f, row] = [await fab.boundingBox(), await last.boundingBox()];
    return !!f && !!row && (row.y + row.height <= f.y || row.y >= f.y + f.height || row.x + row.width <= f.x);
  }).toBe(true);
});

test('four whole days side by side, with totals, the icon of the place and what is left out', async ({ page }) => {
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const row = (id: number, days: number, mode: string, minutes: number, status = 'completed') => ({
    id: String(id), mode, departure: 'A', destination: 'B', targetMinutes: 25, actualMinutes: minutes, status, createdAt: ago(days),
  });
  const rows = [
    row(1, 0, 'flight', 25), row(2, 0, 'cafe', 30), row(3, 1, 'train', 45), row(4, 2, 'library', 10, 'abandoned'), row(5, 2, 'free', 25),
    ...[6, 7, 8, 9, 10, 11].map((id) => row(id, 3, 'flight', 10)), // a full day: more than is listed
    row(12, 4, 'cafe', 25), // the fifth day
  ];
  await page.route('**/api/focus/history', (route) => route.fulfill({ json: rows }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/flights', { waitUntil: 'domcontentloaded' });
  const log = page.getByRole('region', { name: 'Những lần học gần đây' });
  await page.getByRole('button', { name: 'Nhật ký học gần đây' }).click({ timeout: 15_000 });
  const headings = log.getByRole('heading', { level: 3 });
  await expect(headings).toHaveCount(4);
  await expect(headings.nth(0)).toHaveText('Hôm nay · 55 phút');
  await expect(headings.nth(1)).toHaveText('Hôm qua · 45 phút');
  await expect(headings.nth(3)).toContainText('· 60 phút'); // counts the sessions not listed
  await expect(log).toContainText('+ 2 buổi nữa');
  await expect(log.locator('li')).toHaveCount(9);
  await expect(log.getByRole('img', { name: 'Dừng sớm' })).toHaveCount(1);
  const boxes = await headings.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y })));
  expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
  expect(boxes[3].x).toBeGreaterThan(boxes[0].x + 700);
  const card = (await log.boundingBox())!;
  const lastColumn = (await headings.nth(3).boundingBox())!;
  expect(card.x + card.width - (lastColumn.x + lastColumn.width)).toBeLessThan(40); // no empty strip on the right
  await log.scrollIntoViewIfNeeded();
  await log.screenshot({ path: test.info().outputPath('days.png'), animations: 'disabled' });
  await log.getByRole('button', { name: 'Xem cả 12 lần học' }).click();
  await expect(headings).toHaveCount(5);
  await expect(log.locator('li')).toHaveCount(12);
  await log.getByRole('button', { name: 'Thu gọn' }).click();
  await expect(log.locator('li')).toHaveCount(9);
});

test('a session whose time is up says so and offers its result, with the log heading still on the first screen', async ({ page }) => {
  await page.addInitScript(([u]) => {
    const owner = String(JSON.parse(u).id);
    localStorage.setItem(`focus:run:v1:${owner}`, JSON.stringify({ mode: 'library', label: '', startedAt: Date.now() - 30 * 60_000, durationMs: 25 * 60_000, pausedAt: null, pausedMs: 0 }));
  }, [user]);
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/flights', { waitUntil: 'domcontentloaded' });
  const result = page.getByRole('button', { name: 'Xem kết quả: Thư viện đêm' });
  await expect(result).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Đã xong')).toBeVisible();
  await expect(page.getByText('Đang học', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nhật ký học gần đây' })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: test.info().outputPath('hub-over.png'), animations: 'disabled' });
  await result.click();
  await expect(page.getByText('Hoàn thành', { exact: true })).toBeVisible();
});
