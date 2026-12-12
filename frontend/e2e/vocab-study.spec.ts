import { expect, test, type Page } from '@playwright/test';

// Studies a few saved words on /vocabulary/study: flashcards to the summary, and typing practice. Guards the study
// screens while their code is being reorganised. Needs a classic-mode build and the scratch backend.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `vocab.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
const WORDS = [
  ['apple', 'quả táo'],
  ['river', 'dòng sông'],
  ['window', 'cửa sổ'],
  ['teacher', 'giáo viên'],
  ['bridge', 'cây cầu'],
];

let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Vocab E2E', email, password } })).ok()).toBeTruthy();
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } });
  const body = await login.json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
  for (const [word, meaning] of WORDS) {
    const r = await request.post(`${API}/api/vocabulary/my-words`, { data: { word, meaning, language: 'en' }, headers: { Authorization: `Bearer ${token}` } });
    expect(r.ok(), await r.text()).toBeTruthy();
  }
});

async function openStudy(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/vocabulary/study', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /Bắt đầu buổi học/ })).toBeEnabled();
  return problems;
}

test('setup shows the saved words and the four modes', async ({ page }) => {
  const problems = await openStudy(page);
  await expect(page.getByText(/Sẵn sàng với\s*5 từ/)).toBeVisible();
  for (const mode of ['Flashcard', 'Trắc nghiệm', 'Luyện gõ']) await expect(page.getByText(mode, { exact: true }).first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('flashcards: flip and rate every card, then see the summary', async ({ page }) => {
  const problems = await openStudy(page);
  await page.getByRole('button', { name: /Bắt đầu buổi học/ }).click();
  for (let i = 0; i < WORDS.length; i++) {
    await page.getByRole('button', { name: /Lật thẻ xem đáp án/ }).click();
    await page.getByRole('button', { name: /Dễ/ }).first().click();
  }
  await expect(page.getByText('Tổng kết buổi học')).toBeVisible();
  await expect(page.getByText('Tổng số từ')).toBeVisible();
  await expect(page.getByRole('button', { name: /Học buổi mới/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('typing: a right answer is accepted for each word', async ({ page }) => {
  const problems = await openStudy(page);
  await page.getByText('Luyện gõ', { exact: true }).first().click();
  await page.getByRole('button', { name: /Bắt đầu buổi học/ }).click();
  const input = page.getByPlaceholder(/Nhập từ .* (đúng chính tả|tương ứng)/);
  for (let i = 0; i < WORDS.length; i++) {
    await expect(input).toBeVisible();
    const shown = await page.locator('body').innerText();
    const pair = WORDS.find(([w]) => new RegExp(`(^|\\n)${w}(\\n|$)`).test(shown));
    expect(pair, `no seeded word on screen:\n${shown.slice(0, 400)}`).toBeTruthy();
    await input.fill(pair![0]);
    await page.getByRole('button', { name: /Kiểm tra đáp án/ }).click();
    await expect(page.locator('body')).toContainText('Chính xác!');
    const next = page.getByRole('button', { name: /Câu tiếp theo/ }).first();
    await next.click();
  }
  await expect(page.getByText('Tổng kết buổi học')).toBeVisible();
  expect(problems).toEqual([]);
});
