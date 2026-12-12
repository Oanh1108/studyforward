import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// The word list of "Từ vựng của tôi": words show, search and the hide/reveal buttons work, the edit and delete
// dialogs open and delete really removes the word. Guards the screen while its code is being reorganised.
// With E2E_SNAPSHOT_DIR set it also saves what the list shows, to compare before and after such a change.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `vlist.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
const WORDS = [
  ['apple', 'quả táo'],
  ['river', 'dòng sông'],
  ['window', 'cửa sổ'],
];

let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'List E2E', email, password } })).ok()).toBeTruthy();
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } });
  const body = await login.json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
  for (const [word, meaning] of WORDS) {
    const r = await request.post(`${API}/api/vocabulary/my-words`, { data: { word, meaning, language: 'en' }, headers: { Authorization: `Bearer ${token}` } });
    expect(r.ok(), await r.text()).toBeTruthy();
  }
});

async function openList(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => { if (!/playVideo|pauseVideo|seekTo|YT\./.test(e.message)) problems.push(`pageerror: ${e.message}`); }); // the YouTube player is not reachable offline
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/vocabulary?folderId=all', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('quả táo')).toBeVisible();
  return problems;
}

test('shows every word and saves a text snapshot', async ({ page }) => {
  const problems = await openList(page);
  for (const [word, meaning] of WORDS) {
    await expect(page.getByText(word, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(meaning)).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Học từ vựng' })).toBeVisible();
  const dir = process.env.E2E_SNAPSHOT_DIR;
  if (dir) {
    mkdirSync(dir, { recursive: true });
    const text = (await page.locator('body').innerText()).replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    writeFileSync(join(dir, 'vocab-list.txt'), text);
  }
  expect(problems).toEqual([]);
});

test('search narrows the list and clearing it brings every word back', async ({ page }) => {
  await openList(page);
  const box = page.getByPlaceholder('Tìm kiếm trong thư mục này...');
  await box.fill('river');
  await expect(page.getByText('dòng sông')).toBeVisible();
  await expect(page.getByText('quả táo')).toHaveCount(0);
  await box.fill('zzzz-nothing');
  await expect(page.getByText('Xóa tìm kiếm và bộ lọc')).toBeVisible();
  await page.getByText('Xóa tìm kiếm và bộ lọc').click();
  await expect(page.getByText('quả táo')).toBeVisible();
  await expect(page.getByText('cửa sổ')).toBeVisible();
});

test('the meaning can be hidden and revealed again', async ({ page }) => {
  await openList(page);
  await page.getByRole('button', { name: /^Hiển thị/ }).click();
  await page.getByLabel('Nghĩa tiếng Việt').uncheck();
  await expect(page.getByText('quả táo')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hiện tất cả nội dung bị ẩn' }).click();
  await expect(page.getByText('quả táo')).toBeVisible();
});

test('edit opens the word dialog and delete removes the word', async ({ page }) => {
  const problems = await openList(page);
  await page.getByRole('button', { name: 'Chỉnh sửa từ vựng' }).first().click();
  await expect(page.getByText('Chỉnh sửa từ vựng', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng' }).first().click();
  await expect(page.getByText('Chỉnh sửa từ vựng', { exact: true })).toHaveCount(0);

  const before = await page.getByRole('button', { name: 'Xóa từ vựng' }).count();
  await page.getByRole('button', { name: 'Xóa từ vựng' }).first().click();
  await expect(page.getByText('Xóa từ vựng?')).toBeVisible();
  await page.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Xóa từ vựng' })).toHaveCount(before - 1);
  expect(problems).toEqual([]);
});
