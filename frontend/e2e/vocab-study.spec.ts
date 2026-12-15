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
  await expect(page.getByRole('button', { name: /Bắt đầu học/ })).toBeEnabled();
  return problems;
}

test('setup shows the saved words and the four modes', async ({ page }) => {
  const problems = await openStudy(page);
  await expect(page.getByText(/Flashcard\s*·\s*5 từ/)).toBeVisible();
  for (const mode of ['Flashcard', 'Trắc nghiệm', 'Luyện gõ']) await expect(page.getByText(mode, { exact: true }).first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('flashcards: flip and rate every card, then see the summary', async ({ page }) => {
  const problems = await openStudy(page);
  await page.getByRole('button', { name: /Bắt đầu học/ }).click();
  for (let i = 0; i < WORDS.length; i++) {
    await page.getByRole('button', { name: /Lật thẻ xem đáp án/ }).click();
    await page.getByRole('button', { name: /Dễ/ }).first().click();
  }
  await expect(page.getByRole('heading', { name: /^Tổng kết/ })).toBeVisible();
  // the count is said once, under the verdict
  await expect(page.getByText(new RegExp(`Đúng ${WORDS.length}/${WORDS.length} ·`))).toBeVisible();
  await expect(page.getByText('Tổng số từ')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Học buổi mới/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('typing: a right answer is accepted for each word', async ({ page }) => {
  const problems = await openStudy(page);
  await page.getByText('Luyện gõ', { exact: true }).first().click();
  await page.getByRole('button', { name: /Bắt đầu học/ }).click();
  const input = page.getByPlaceholder(/Nhập từ .* (đúng chính tả|tương ứng)/);
  for (let i = 0; i < WORDS.length; i++) {
    await expect(input).toBeVisible();
    // the running result beside the question lists earlier answers, so read only what comes before it
    const shown = (await page.locator('body').innerText()).split('Kết quả buổi học')[0];
    const pair = WORDS.find(([w]) => new RegExp(`(^|\\n)${w}(\\n|$)`).test(shown));
    expect(pair, `no seeded word on screen:\n${shown.slice(0, 400)}`).toBeTruthy();
    await input.fill(pair![0]);
    await page.getByRole('button', { name: /Kiểm tra đáp án/ }).click();
    await expect(page.locator('body')).toContainText('Chính xác!');
    const next = page.getByRole('button', { name: /Câu tiếp theo/ }).first();
    await next.click();
  }
  await expect(page.getByRole('heading', { name: /^Tổng kết/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('the summary keeps the two columns, with the missed word first on the right', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1536, height: 704 });
  await openStudy(page);
  await page.getByRole('button', { name: /Bắt đầu học/ }).click();
  for (let i = 0; i < WORDS.length; i++) {
    await page.getByRole('button', { name: /Lật thẻ xem đáp án/ }).click();
    await page.getByRole('button', { name: i === 2 ? /Chưa nhớ/ : /Dễ/ }).first().click();
  }
  const heading = page.getByRole('heading', { name: 'Còn 1 từ cần nhớ' });
  const panel = page.getByRole('complementary', { name: 'Kết quả buổi học' });
  await expect(panel.getByRole('listitem')).toHaveCount(WORDS.length);
  await expect(panel.getByRole('listitem').first().getByRole('img', { name: 'Cần ôn' })).toBeVisible();
  const review = page.getByRole('button', { name: /Ôn lại \d+ từ/ });
  await expect(review).toBeInViewport({ ratio: 1 });
  const right = (await panel.boundingBox())!.x;
  expect((await heading.boundingBox())!.x).toBeLessThan(right);
  expect((await review.boundingBox())!.x).toBeLessThan(right);
  await page.screenshot({ path: testInfo.outputPath('study-summary.png'), animations: 'disabled' });
});

test('while studying, the result so far sits beside the card', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1536, height: 704 });
  await openStudy(page);
  await page.getByRole('button', { name: /Bắt đầu học/ }).click();
  const panel = page.getByRole('complementary', { name: 'Kết quả buổi học' });
  const flip = page.getByRole('button', { name: /Lật thẻ xem đáp án/ });
  await expect(panel).toContainText('Từ nào bạn trả lời xong sẽ hiện ở đây.');
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  const card = (await flip.boundingBox())!;
  expect((await panel.boundingBox())!.x).toBeGreaterThan(card.x + card.width);
  await flip.click();
  await page.getByRole('button', { name: /Chưa nhớ/ }).first().click();
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await expect(panel.getByRole('img', { name: 'Cần ôn' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('study-running.png'), animations: 'disabled' });
});

test('a session left half way is offered on the dashboard and carries on from there', async ({ page }) => {
  const problems = await openStudy(page);
  await page.getByRole('button', { name: /Bắt đầu học/ }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: /Lật thẻ xem đáp án/ }).click();
    await page.getByRole('button', { name: /Dễ/ }).first().click();
  }
  await expect(page.getByRole('button', { name: /Lật thẻ xem đáp án/ })).toBeVisible();
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  const next = page.getByRole('region', { name: 'Việc tiếp theo' });
  await expect(next).toContainText('Học tiếp phiên từ vựng của bạn');
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.screenshot({ path: test.info().outputPath('dash.png'), animations: 'disabled' });
  await expect(next).not.toContainText('undefined');
  await next.getByRole('button', { name: /Tiếp tục ôn tập/ }).click();
  // straight back into the cards, not to the setup screen
  await expect(page.getByRole('button', { name: /Lật thẻ xem đáp án/ })).toBeVisible();
  expect(problems).toEqual([]);
});
