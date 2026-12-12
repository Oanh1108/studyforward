import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// The farm: the four tabs show, and one full round works: buy a fertiliser, plant, make the crop ripe, harvest, then sell it
// from the barn. Guards the page while its code is being reorganised. With E2E_SNAPSHOT_DIR set it saves what each tab shows.
// The farm lives in the browser (local storage), so only the sign-in needs the scratch backend.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `farm.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';

let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Farm E2E', email, password } })).ok()).toBeTruthy();
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } });
  const body = await login.json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

async function openFarm(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => { if (!/playVideo|pauseVideo|seekTo|YT\./.test(e.message)) problems.push(`pageerror: ${e.message}`); }); // the YouTube player is not reachable offline
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/farm', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /Khu Vườn/ })).toBeVisible();
  return problems;
}

async function snap(page: Page, name: string) {
  const dir = process.env.E2E_SNAPSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  // the countdowns tick, so their numbers are blanked
  const text = (await page.locator('body').innerText()).replace(/\d+s\b/g, '#s').replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  writeFileSync(join(dir, `farm-${name}.txt`), text);
}

test('the four tabs show their content', async ({ page }) => {
  const problems = await openFarm(page);
  await expect(page.getByText('Đất trống • Bấm để gieo hạt').first()).toBeVisible();
  await snap(page, '1-garden');
  await page.getByRole('button', { name: /Cửa Hàng/ }).click();
  await expect(page.getByText('Nông Cụ, Nước Tưới & Phân Bón')).toBeVisible();
  await snap(page, '2-shop');
  await page.getByRole('button', { name: /Kho Nông Sản/ }).click();
  await expect(page.getByText('Kho nông sản hiện đang trống')).toBeVisible();
  await snap(page, '3-barn');
  await page.getByRole('button', { name: /Kiếm Sao/ }).click();
  await page.waitForTimeout(300);
  await snap(page, '4-earn');
  expect(problems).toEqual([]);
});

test('a full round: buy fertiliser, plant, ripen, harvest, sell', async ({ page }) => {
  const problems = await openFarm(page);
  await page.getByRole('button', { name: /Cửa Hàng/ }).click();
  await page.getByRole('button', { name: /^Mua 120 ⭐/ }).click();
  await expect(page.getByText(/Mua 120 ⭐ \(Có: 2\)/)).toBeVisible();

  await page.getByRole('button', { name: /Khu Vườn/ }).click();
  await page.getByText('Đất trống • Bấm để gieo hạt').first().click();
  await expect(page.getByText('Chọn Hạt Giống Gieo Trồng')).toBeVisible();
  await snap(page, '5-plant-modal');
  await page.getByRole('button', { name: /& Gieo|^Gieo/ }).first().click();
  await expect(page.getByText('Chọn Hạt Giống Gieo Trồng')).toHaveCount(0);

  await page.locator('button[title^="Phân bón thần tốc"]').first().click();
  await expect(page.getByText('✨ CHÍN RỒI')).toBeVisible();
  await page.getByRole('button', { name: /✨/ }).filter({ hasNotText: 'CHÍN' }).first().click({ force: true }); // the ripe plot animates, so it is never 'stable'

  await page.getByRole('button', { name: /Kho Nông Sản/ }).click();
  await expect(page.getByText('Kho nông sản hiện đang trống')).toHaveCount(0);
  await snap(page, '6-barn-full');
  await page.getByRole('button', { name: /Bán Tất Cả Nông Sản/ }).click();
  await expect(page.getByText('Kho nông sản hiện đang trống')).toBeVisible();
  expect(problems).toEqual([]);
});
