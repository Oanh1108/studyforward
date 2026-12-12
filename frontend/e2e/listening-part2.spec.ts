import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// Walks through Part 2 of the listening practice (the only part that has questions today): choose an answer, go on to
// dictation, type, check, hint, explanation, next question. With E2E_SNAPSHOT_DIR set it saves what the page shows after
// each step, to compare before and after a refactor. Needs a classic-mode build and the scratch backend.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `part2.e2e.${Date.now()}@example.test`;
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  await request.post(`${API}/api/auth/register`, { data: { name: 'Part Two', email, password: 'Passw0rd!Test1' } });
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password: 'Passw0rd!Test1', rememberMe: true }, headers: { Origin: 'http://localhost:3124' } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

const steady = (t: string) => t.replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

async function snap(page: Page, name: string) {
  const dir = process.env.E2E_SNAPSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `part2_${name}.txt`), steady(await page.locator('body').innerText()));
}

test('Part 2: answer, dictation, check, hint, explanation, next question', async ({ page }) => {
  const errors: string[] = [];
  // the YouTube player cannot load in the test environment (no outside network), so its calls fail: not part of what is under test
  page.on('pageerror', (e) => { if (!/playVideo|pauseVideo|seekTo|YT\./.test(e.message)) errors.push(e.message); });
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);

  await page.goto('/listening/part/2?year=2023&test=1', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/CÂU 7 \/ 31/)).toBeVisible();
  await snap(page, '1_start');

  await page.getByText('A', { exact: true }).first().click();
  await expect(page.getByText('Đáp án đúng')).toBeVisible();
  await expect(page.getByText(/Bạn đã chọn/)).toBeVisible();
  await snap(page, '2_answered');

  await page.getByRole('button', { name: /Tiếp tục: Chép chính tả/ }).click();
  await expect(page.getByText(/BƯỚC 2: CHÉP CHÍNH TẢ/)).toBeVisible();
  await snap(page, '3_dictation');

  await page.locator('textarea:visible, input[type=text]:visible').first().fill('A three day vacation');
  await page.getByRole('button', { name: /Kiểm tra/ }).click();
  await page.waitForTimeout(500);
  await snap(page, '4_checked');

  await page.getByRole('button', { name: /Gợi ý/ }).click();
  await page.waitForTimeout(300);
  await snap(page, '5_hint');

  await page.getByRole('button', { name: /Mở giải thích/ }).click();
  await page.waitForTimeout(400);
  await snap(page, '6_explained');

  await page.getByRole('button', { name: /^←$/ }).first().click();
  await page.waitForTimeout(400);
  await snap(page, '7_back');

  await page.getByRole('button', { name: /Câu tiếp theo/ }).first().click();
  await expect(page.getByText(/CÂU 8 \/ 31/)).toBeVisible();
  await snap(page, '8_next');

  expect(errors, errors.join('\n')).toEqual([]);
});
