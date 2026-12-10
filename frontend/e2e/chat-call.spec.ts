import { expect, test } from '@playwright/test';

// A voice call with the floating tutor: it listens (a fake microphone plays one loud sound, then silence), sends what was
// heard, shows and speaks the answer, listens again, and "Kết thúc" ends it. The tutor's answer and the speech-to-text
// are replaced here; what is checked is the loop and the screen.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = 'http://localhost:3999';
const email = `call.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Call E2E', email, password } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

test('call: listen, send, show the answer, listen again, hang up', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => { if (!/playVideo|pauseVideo|seekTo|YT\./.test(e.message)) problems.push(e.message); });
  const sent: string[][] = [];
  await page.route('**/api/communication/chat', async (route) => {
    const body = route.request().postDataJSON() as { messages: Array<{ role: string; text: string }> };
    sent.push(body.messages.filter((m) => m.role === 'user').map((m) => m.text));
    await route.fulfill({ json: { reply: 'Nice to meet you! What do you do?', replyVi: 'Rất vui được gặp bạn!', feedback: null } });
  });
  await page.route('**/api/speaking/transcribe', (route) => route.fulfill({ json: { transcript: 'Hello, my name is Anna.' } }));
  await page.route(/huggingface\.co|hf\.co/, (route) => route.abort()); // the on-device model: fall back to the server
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });

  await page.getByRole('button', { name: 'Mở chat với gia sư AI' }).click();
  await page.getByRole('button', { name: 'Gọi thoại với gia sư AI' }).click();
  await expect(page.getByTestId('call-view')).toBeVisible();
  await expect(page.getByText('Đang nghe bạn nói...')).toBeVisible({ timeout: 15_000 });

  // the loud sound ends, the pause is noticed, the words are sent and the answer is shown
  await expect(page.getByText('Hello, my name is Anna.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Nice to meet you! What do you do?').last()).toBeVisible({ timeout: 30_000 });
  expect(sent.at(-1)).toEqual(['Hello, my name is Anna.']);

  // after the answer it listens again
  await expect(page.getByText(/Đang nghe|Đang bật micro/)).toBeVisible({ timeout: 40_000 });

  await page.getByRole('button', { name: /Kết thúc/ }).click();
  await expect(page.getByTestId('call-view')).toHaveCount(0);
  await expect(page.getByPlaceholder('Nhập tin nhắn…')).toBeVisible();
  // the conversation stays in the chat
  await expect(page.getByText('Hello, my name is Anna.').first()).toBeVisible();
  expect(problems).toEqual([]);
});
