import { expect, test } from '@playwright/test';

// The video lessons stand test by test with how many were watched, each picture says its part, and the page has a name.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `courses.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Course E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

test('videos are grouped by test, in part order, with the part on the picture', async ({ page }, testInfo) => {
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [token, user]);
  const video = (id: number, testName: string, part: number, title: string, watched = false) => ({ id, kind: 'test', title, testName, part, description: '', youtubeId: null, fileUrl: 'https://example.test/a.mp4', coverUrl: null, watched });
  await page.route('**/api/course-videos', (route) => route.fulfill({ json: [
    video(1, '2023 - TEST 3', 7, 'Chữa câu 186 - 200'), video(2, '2023 - TEST 4', 2, 'Chữa câu 7 - 31', true),
    video(3, '2023 - TEST 3', 7, 'Chữa câu 161 - 175'), video(4, '2023 - TEST 4', 1, 'Chữa câu 1 - 6'),
  ] }));
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/courses', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { level: 1, name: 'Video bài giảng' })).toBeVisible({ timeout: 20_000 });
  const third = page.getByRole('region', { name: '2023 - TEST 3' });
  const fourth = page.getByRole('region', { name: '2023 - TEST 4' });
  await expect(third).toContainText('đã xem 0/2');
  await expect(fourth).toContainText('đã xem 1/2');
  await expect(third.getByRole('listitem')).toHaveCount(2);
  await expect(third.getByRole('listitem').first()).toContainText('Chữa câu 161 - 175');
  await expect(fourth.getByRole('listitem').first()).toContainText('Chữa câu 1 - 6');
  await expect(fourth.getByRole('listitem').first()).toContainText('Part 1');
  await page.screenshot({ path: testInfo.outputPath('courses.png'), animations: 'disabled' });
});
