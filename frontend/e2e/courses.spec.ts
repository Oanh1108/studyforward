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
  await page.route('**/api/course-videos?language=en', (route) => route.fulfill({ json: [
    video(1, '2023 - TEST 3', 7, 'Chữa câu 186 - 200'), video(2, '2023 - TEST 4', 2, 'Chữa câu 7 - 31', true),
    video(3, '2023 - TEST 3', 7, 'Chữa câu 161 - 175'), video(4, '2023 - TEST 4', 1, 'Chữa câu 1 - 6'),
    { ...video(5, '2023 - TEST 3', 7, 'Chữa câu 176 - 185'), positionSeconds: 1390, durationSeconds: 2235, lastPlayedAt: '2026-01-01T00:00:00Z' },
  ] }));
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/courses', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { level: 1, name: 'Video bài giảng' })).toBeVisible({ timeout: 20_000 });
  const third = page.getByRole('region', { name: '2023 - TEST 3' });
  const fourth = page.getByRole('region', { name: '2023 - TEST 4' });
  // nothing is said about a test nobody has started
  await expect(third).not.toContainText('đã xem');
  await expect(fourth).toContainText('đã xem 1/2');
  await expect(third.getByRole('listitem')).toHaveCount(3);
  await expect(third.getByRole('listitem').first()).toContainText('Chữa câu 161 - 175');
  await expect(fourth.getByRole('listitem').first()).toContainText('Chữa câu 1 - 6');
  await expect(fourth.getByRole('listitem').first()).toContainText('Part 1');
  // the cover shows the question numbers, and an untouched video says nothing about being unwatched
  await expect(third.getByRole('listitem').first()).toContainText('161–175');
  await expect(page.getByText('Chưa xem')).toHaveCount(0);
  const next = page.getByRole('region', { name: 'Xem tiếp' });
  await expect(next).toContainText('Chữa câu 176 - 185');
  await expect(next).toContainText('Còn 15 phút');
  // two short tests share one row
  const [a, b] = [(await third.boundingBox())!, (await fourth.boundingBox())!];
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  await page.screenshot({ path: testInfo.outputPath('courses.png'), animations: 'disabled' });

  // the parts are one dropdown, with each part there is, and it narrows the grid
  const part = page.getByRole('button', { name: 'Part', exact: true });
  await part.click();
  await expect(page.getByRole('option')).toHaveText(['Mọi Part', 'Part 1', 'Part 2', 'Part 7']);
  await page.getByRole('option', { name: 'Part 7' }).click();
  await expect(third.getByRole('listitem')).toHaveCount(3);
  await expect(fourth).toHaveCount(0);
  await part.click();
  await page.getByRole('option', { name: 'Mọi Part' }).click();
  await expect(fourth.getByRole('listitem')).toHaveCount(2);
});
