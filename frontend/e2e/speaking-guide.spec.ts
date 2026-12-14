import { expect, test } from '@playwright/test';

// The hint of a speaking sentence: its pattern and the words to use, before answering and on the result. The AI is
// stubbed, so no quota is spent and the answer is always the same.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `speak.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';
let sessionId = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Speaking E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
  const session = await request.post(`${API}/api/speaking/sessions`, {
    headers: { Authorization: `Bearer ${token}`, Origin: ORIGIN },
    data: { language: 'en', topic: 'Giới thiệu bản thân', level: 'A1', mode: 'translate', requestedCount: 2 },
  });
  expect(session.ok(), await session.text()).toBeTruthy();
  sessionId = (await session.json()).id;
});

test('the hint gives the pattern and words, and they stay on the result', async ({ page }, testInfo) => {
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [token, user]);
  let asked = 0;
  await page.route('**/api/speaking/prompts/*/guide', (route) => {
    asked += 1;
    return route.fulfill({
      headers: { 'access-control-allow-origin': ORIGIN, 'access-control-allow-credentials': 'true' },
      json: { pattern: 'I hope to [động từ] my [danh từ]', explanation: 'Dùng khi nói về điều bạn mong làm được.', vocabulary: [{ word: 'improve', meaning: 'cải thiện' }] },
    });
  });
  await page.route('**/api/speaking/evaluate', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': ORIGIN, 'access-control-allow-credentials': 'true' },
      json: { score: 40, fluency: null, pronunciation: null, feedback: 'Thiếu ý.' },
    }),
  );
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto(`/speaking/session/${sessionId}`, { waitUntil: 'domcontentloaded' });

  const hint = page.getByRole('button', { name: 'Gợi ý' });
  await expect(hint).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Cấu trúc câu')).toHaveCount(0);
  await hint.click();
  await expect(page.getByText('Cấu trúc câu')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Từ nên dùng' })).toContainText('improve cải thiện');
  await expect(page.getByText(/Câu bắt đầu bằng:/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('speaking-hint.png'), fullPage: true, animations: 'disabled' });

  await page.getByRole('button', { name: /Gõ câu trả lời/ }).click();
  await page.getByRole('textbox', { name: 'Câu trả lời của bạn' }).fill('I am going to get a drink.');
  await page.getByRole('button', { name: 'Chấm điểm' }).click();
  await expect(page.getByText('Nhận xét chi tiết')).toBeVisible();
  await expect(page.getByText('Cấu trúc câu')).toBeVisible();
  expect(asked, 'the guide is asked for once').toBe(1);
  await page.screenshot({ path: testInfo.outputPath('speaking-result.png'), fullPage: true, animations: 'disabled' });
});
