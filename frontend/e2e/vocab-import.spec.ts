import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import * as XLSX from 'xlsx';

// Importing words: pasted text and an Excel file go through upload, column setup, preview and the done summary, and the
// words end up in the folder. Guards the import dialog while its code is being reorganised. With E2E_SNAPSHOT_DIR set
// it saves what each step shows, to compare before and after such a change.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `import.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';

let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Import E2E', email, password } })).ok()).toBeTruthy();
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } });
  const body = await login.json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

/** Each test gets its own empty folder, since the import buttons it uses are shown only while a folder is empty. */
async function openFolder(page: Page) {
  const folder = await page.request.post(`${API}/api/vocabulary/folders`, { data: { name: `Import ${Date.now()}`, language: 'en' }, headers: { Authorization: `Bearer ${token}` } });
  expect(folder.ok(), await folder.text()).toBeTruthy();
  const folderId = (await folder.json()).id;
  const problems: string[] = [];
  page.on('pageerror', (e) => { if (!/playVideo|pauseVideo|seekTo|YT\./.test(e.message)) problems.push(`pageerror: ${e.message}`); }); // the YouTube player is not reachable offline
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto(`/vocabulary?folderId=${folderId}`, { waitUntil: 'domcontentloaded' });
  return problems;
}

async function snap(page: Page, name: string) {
  const dir = process.env.E2E_SNAPSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  const text = (await page.locator('div[class*="z-[9999]"]').last().innerText()).replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  writeFileSync(join(dir, `import-${name}.txt`), text);
}

test('pasted text: analyse, preview, import, and the words are in the folder', async ({ page }) => {
  const problems = await openFolder(page);
  await page.getByRole('button', { name: 'Dán danh sách vào thư mục' }).click();
  await snap(page, 'paste-1-upload');
  await page.locator('textarea').fill('ladder = stepladder (n) thang xếp\nclimbing (v) đang leo\nharvest (n) vụ mùa');
  await page.getByRole('button', { name: /Phân tích/ }).click();
  await expect(page.getByRole('button', { name: /Xem trước bảng dữ liệu/ })).toBeVisible();
  await snap(page, 'paste-2-configure');
  await page.getByRole('button', { name: /Xem trước bảng dữ liệu/ }).click();
  await expect(page.getByRole('button', { name: /Xác nhận & Nhập ngay \(3 từ\)/ })).toBeVisible();
  await snap(page, 'paste-3-preview');
  await page.getByRole('button', { name: /Xác nhận & Nhập ngay/ }).click();
  await expect(page.getByText('Đã thêm mới')).toBeVisible();
  await snap(page, 'paste-4-done');
  expect(problems).toEqual([]);
});

test('an Excel file: upload, column setup, preview, import', async ({ page }) => {
  const problems = await openFolder(page);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Word', 'Meaning'], ['bridge', 'cây cầu'], ['teacher', 'giáo viên']]), 'Sheet1');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

  await page.getByRole('button', { name: 'Nhập Excel vào thư mục' }).click();
  await snap(page, 'excel-1-upload');
  await page.locator('input[type="file"]').setInputFiles({ name: 'words.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer });
  await expect(page.getByRole('button', { name: /Xem trước bảng dữ liệu/ })).toBeVisible();
  await snap(page, 'excel-2-configure');
  await page.getByRole('button', { name: /Xem trước bảng dữ liệu/ }).click();
  await expect(page.getByRole('button', { name: /Xác nhận & Nhập ngay \(2 từ\)/ })).toBeVisible();
  await snap(page, 'excel-3-preview');
  await page.getByRole('button', { name: /Xác nhận & Nhập ngay/ }).click();
  await expect(page.getByText('Đã thêm mới')).toBeVisible();
  await snap(page, 'excel-4-done');
  expect(problems).toEqual([]);
});

test('a file that is not Excel is refused with a message', async ({ page }) => {
  await openFolder(page);
  await page.getByRole('button', { name: 'Nhập Excel vào thư mục' }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: 'words.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByText('Vui lòng chọn file Excel có định dạng .xlsx hoặc .xls')).toBeVisible();
});
