import { expect, test } from '@playwright/test';

// Each language is its own course: switching moves to that course's home, every section is still there (with that
// course's own material, empty until added), and the AI conversation is asked for that language.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const headers = { Origin: 'http://localhost:3124' };

test('switching to Korean changes the whole course', async ({ page, request }, testInfo) => {
  const email = `course.e2e.${Date.now()}@example.test`;
  const password = 'Passw0rd!Test1';
  await request.post(`${API}/api/auth/register`, { data: { name: 'Course E2E', email, password }, headers });
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers })).json();
  await page.addInitScript(([t, u]) => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1');
      localStorage.setItem('accessToken', t);
      localStorage.setItem('user', u);
      localStorage.setItem('rememberMe', 'true');
    }
  }, [body.accessToken, JSON.stringify(body.user)]);
  // the AI is not called: what matters is what it is asked
  const asked: string[] = [];
  await page.route('**/api/communication/chat', (route) => {
    asked.push(route.request().postDataJSON().language);
    return route.fulfill({ json: { reply: '어서 오세요.', replyVi: 'Mời vào.', suggestions: [], vocabulary: [], goalsDone: [] } });
  });
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/communication', { waitUntil: 'domcontentloaded' });
  const menu = page.locator('aside').first();
  await expect(menu.getByRole('link', { name: 'Nghe chép' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('At a coffee shop')).toBeVisible();

  await menu.getByRole('button', { name: /Course E2E|CE|tài khoản/i }).last().click();
  await page.getByRole('button', { name: 'Tiếng Hàn', exact: true }).click();

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(menu.getByRole('link', { name: '말하기 연습' })).toBeVisible();
  for (const kept of ['영상', '받아쓰기', '엔터테인먼트']) await expect(menu.getByRole('link', { name: kept })).toBeVisible();
  await expect(page.getByText('Thêm những từ Tiếng Hàn đầu tiên')).toBeVisible();
  await expect(menu.getByTestId('course-badge')).toHaveText('KO');
  // the festive word corner teaches English, so it belongs to that course only
  await expect(page.getByText(/Góc từ vựng/)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('home-ko.png'), animations: 'disabled' });

  await page.goto('/communication', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('At a coffee shop')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bắt đầu' }).first().click();
  await expect(page.getByText('어서 오세요.')).toBeVisible();
  expect(asked).toEqual(['ko']);
  await expect(page.getByPlaceholder('Nói hoặc gõ bằng tiếng hàn...')).toBeVisible();

  // every section opens in the Korean course, and the English-only ready-made material stays out of it
  await page.goto('/dictation', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /Khóa .* chưa có mục này/ })).toHaveCount(0);
  await expect(page.locator('main, body').first()).toBeVisible();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: testInfo.outputPath('dictation-ko.png'), animations: 'disabled' });
  for (const path of ['/listening', '/exams', '/courses', '/paths', '/entertainment']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/Application error|This page could not be found|Khóa .* chưa có mục này/)).toHaveCount(0);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: testInfo.outputPath(`${path.slice(1)}-ko.png`), animations: 'disabled' });
  }
});
