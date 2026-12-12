import { expect, test, type Page } from '@playwright/test';

// The drawing boards: a drawing reaches the server even if the learner leaves at once, a board that is gone or a server that is down is
// explained instead of spinning forever, and a save made from another place is noticed instead of silently overwritten.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `board.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';
const auth = () => ({ Authorization: `Bearer ${token}`, Origin: ORIGIN });

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Board E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
});

async function createBoard(request: import('@playwright/test').APIRequestContext, name: string): Promise<string> {
  const res = await request.post(`${API}/api/study-boards`, { headers: auth(), data: { name } });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).id;
}

async function openBoard(page: Page, id: string) {
  await page.addInitScript((boardId) => sessionStorage.setItem('activeBoardId', boardId), id);
  await page.goto('/study-board', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.tl-canvas')).toBeVisible({ timeout: 20_000 });
}

async function drawRectangle(page: Page, at = { x: 300, y: 250 }) {
  const box = (await page.locator('.tl-canvas').boundingBox())!;
  await page.keyboard.press('r');
  await page.mouse.move(box.x + at.x, box.y + at.y);
  await page.mouse.down();
  await page.mouse.move(box.x + at.x + 160, box.y + at.y + 100, { steps: 6 });
  await page.mouse.up();
}

test('a board that no longer exists says so and leads back to the list', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('seededBoard')) { sessionStorage.setItem('seededBoard', '1'); sessionStorage.setItem('activeBoardId', '11111111-1111-4111-8111-111111111111'); } }); // once: a reload must not bring it back
  await page.goto('/study-board', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('alert').filter({ hasText: 'Bảng này không còn nữa' })).toBeVisible();
  await page.getByRole('button', { name: 'Về danh sách bảng' }).click();
  await expect(page.getByRole('heading', { name: /Bảng học từ/ })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('activeBoardId'))).toBeNull();
});

test('a failed list load is an error with a retry, not an empty account', async ({ page }) => {
  await page.route('**/api/study-boards', (r) => r.request().method() === 'GET' ? r.abort() : r.continue());
  await page.goto('/study-board', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('alert').filter({ hasText: 'Không tải được danh sách bảng' })).toBeVisible();
  await expect(page.getByText('Chọn 1 mẫu bảng')).toHaveCount(0);
  await page.unroute('**/api/study-boards');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('heading', { name: /Bảng học từ/ })).toBeVisible();
});

test('leaving right after drawing still saves the drawing to the server', async ({ page, request }) => {
  const id = await createBoard(request, 'Save on leave');
  await openBoard(page, id);
  await drawRectangle(page);
  await page.getByRole('button', { name: 'Quay lại danh sách bảng' }).click(); // well inside the 2 second delay
  await expect(page.getByRole('heading', { name: /Bảng học từ/ })).toBeVisible();

  const saved = await (await request.get(`${API}/api/study-boards/${id}`, { headers: auth() })).json();
  expect(saved.version).toBeGreaterThan(1);
  expect(JSON.stringify(saved.data)).toContain('"typeName":"shape"');
});

test('a save made from elsewhere is noticed, and "Tải bản mới" takes the newer copy', async ({ page, request }) => {
  const id = await createBoard(request, 'Conflict');
  await openBoard(page, id);
  // another device saves first
  const first = await (await request.get(`${API}/api/study-boards/${id}`, { headers: auth() })).json();
  expect((await request.put(`${API}/api/study-boards/${id}/data`, { headers: auth(), data: { data: { elsewhere: true }, version: first.version } })).ok()).toBeTruthy();

  await drawRectangle(page);
  await expect(page.getByTestId('save-status')).toContainText('Bảng đã được lưu ở nơi khác', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Tải bản mới' }).click();
  await expect(page.getByTestId('save-status')).not.toContainText('nơi khác');
});

test('picking a template opens a board that already has its content, and the server keeps it', async ({ page, request }) => {
  // the templates only show on an account with no boards, so use a fresh one
  const mail = `board.tpl.${Date.now()}@example.test`;
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Tpl E2E', email: mail, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const login = await (await request.post(`${API}/api/auth/login`, { data: { email: mail, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [login.accessToken, JSON.stringify(login.user)]);

  await page.goto('/study-board', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Sơ đồ tư duy Từ vựng/ }).click();
  await expect(page.locator('.tl-canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.tl-shape').first()).toBeVisible();
  expect(await page.locator('.tl-shape').count()).toBeGreaterThanOrEqual(5);

  await page.getByRole('button', { name: 'Quay lại danh sách bảng' }).click();
  await expect(page.getByRole('heading', { name: /Bảng học từ/ })).toBeVisible();
  const boards = await (await request.get(`${API}/api/study-boards`, { headers: { Authorization: `Bearer ${login.accessToken}`, Origin: ORIGIN } })).json();
  const saved = await (await request.get(`${API}/api/study-boards/${boards[0].id}`, { headers: { Authorization: `Bearer ${login.accessToken}`, Origin: ORIGIN } })).json();
  expect(JSON.stringify(saved.data)).toContain('Nhóm từ 1');
});
