import { expect, test } from '@playwright/test';

// The shared study room lists the learners currently studying, with their place and topic, and is reachable from the dashboard.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const stamp = Date.now();
const password = 'Passw0rd!Test1';

async function signUp(request: import('@playwright/test').APIRequestContext, name: string) {
  const email = `room.${name.toLowerCase()}.${stamp}@example.test`;
  const reg = await request.post(`${API}/api/auth/register`, { data: { name, email, password }, headers: { Origin: 'http://localhost:3124' } });
  expect(reg.ok(), await reg.text()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } })).json();
  return { token: body.accessToken as string, user: JSON.stringify(body.user) };
}

test('a learner sees who else is studying, and the dashboard links to the room', async ({ page, request }) => {
  const me = await signUp(request, 'Viewer');
  const other = await signUp(request, 'Studymate');
  const board = await request.post(`${API}/api/focus/cabin/board`, {
    headers: { Authorization: `Bearer ${other.token}`, Origin: 'http://localhost:3124' },
    data: { mode: 'cafe', seat: '3A', departure: 'A', destination: 'B', targetMinutes: 45, startedAt: Date.now() - 12 * 60000, topic: 'Part 5 TOEIC' },
  });
  expect(board.ok()).toBeTruthy();

  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [me.token, me.user]);

  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Phòng học chung/ }).click();
  await expect(page).toHaveURL(/\/community$/);

  await expect(page.getByRole('heading', { name: 'Phòng học chung' })).toBeVisible();
  const row = page.getByTestId('room-learner').filter({ hasText: 'Studymate' });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Part 5 TOEIC');
  await expect(row).toContainText('mục tiêu 45 phút');
  await expect(page.getByRole('region', { name: 'Quán cà phê' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Vào học cùng/ })).toHaveAttribute('href', '/flights');
  await expect(page.getByTestId('room-total')).toContainText('phút');
  await expect(page.getByRole('progressbar', { name: /Studymate/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Phòng học chung' }).first()).toHaveAttribute('aria-current', 'page');

  // an outage is not an empty room: the last list stays and an alert offers a retry
  await page.route('**/api/focus/cabin', (r) => r.abort());
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByRole('alert').filter({ hasText: 'Mất kết nối' })).toBeVisible();
  await expect(row).toBeVisible();
  await page.unroute('**/api/focus/cabin');
  await page.getByRole('button', { name: /Thử lại/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Mất kết nối' })).toHaveCount(0);
});
