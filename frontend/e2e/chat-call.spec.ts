import { expect, test } from '@playwright/test';

// A voice call with the floating tutor: it listens (a fake microphone plays one loud sound, then silence), sends what was
// heard, shows and speaks the answer, listens again, and "Kết thúc" ends it. The tutor's answer and the speech-to-text
// are replaced here; what is checked is the loop and the screen.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `call.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Call E2E', email, password }, headers: { Origin: 'http://localhost:3124' } })).ok()).toBeTruthy();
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

  // what the machine heard is shown first, with a countdown, so a wrong guess can be fixed; left alone it is sent
  await expect(page.getByTestId('call-review')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel(/Máy nghe được/)).toHaveValue('Hello, my name is Anna.');
  await expect(page.getByText('Hello, my name is Anna.').first()).toBeVisible({ timeout: 30_000 });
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

test('call: a wrong guess can be fixed before it is sent, and the countdown stops while fixing', async ({ page }) => {
  const sent: string[] = [];
  await page.route('**/api/communication/chat', async (route) => {
    const body = route.request().postDataJSON() as { messages: Array<{ role: string; text: string }> };
    sent.push(body.messages.filter((m) => m.role === 'user').at(-1)?.text ?? '');
    await route.fulfill({ json: { reply: 'Good choice!', replyVi: 'Lựa chọn tốt!', feedback: null } });
  });
  await page.route('**/api/speaking/transcribe', (route) => route.fulfill({ json: { transcript: 'I want to replace the fur nature.' } }));
  await page.route(/huggingface\.co|hf\.co/, (route) => route.abort());
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Mở chat với gia sư AI' }).click();
  await page.getByRole('button', { name: 'Gọi thoại với gia sư AI' }).click();

  const box = page.getByLabel(/Máy nghe được/);
  await expect(box).toHaveValue('I want to replace the fur nature.', { timeout: 30_000 });
  await box.fill('I want to replace the furniture.');
  await expect(page.getByText('Đã dừng đếm')).toBeVisible();
  await page.waitForTimeout(4500); // longer than the countdown: nothing may be sent meanwhile
  expect(sent).toEqual([]);
  await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(page.getByText('Good choice!').last()).toBeVisible({ timeout: 30_000 });
  expect(sent).toEqual(['I want to replace the furniture.']);
});

test('chat: what the microphone heard lands in the box with "Nói lại", and saying it again clears it', async ({ page }) => {
  let asked: { context?: string; language?: string } = {};
  await page.route('**/api/speaking/transcribe', (route) => { asked = route.request().postDataJSON(); return route.fulfill({ json: { transcript: 'I want to replace the fur nature.' } }); });
  await page.route(/huggingface\.co|hf\.co/, (route) => route.abort());
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Mở chat với gia sư AI' }).click();

  await page.getByRole('button', { name: 'Nói bằng micro' }).click();
  await expect(page.getByRole('button', { name: 'Dừng ghi âm' })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2500); // the fake microphone's one loud sound, then quiet
  await page.getByRole('button', { name: 'Dừng ghi âm' }).click();

  await expect(page.getByPlaceholder('Nhập tin nhắn…')).toHaveValue('I want to replace the fur nature.', { timeout: 30_000 });
  const check = page.getByTestId('mic-check');
  await expect(check).toBeVisible();
  await check.getByRole('button', { name: 'Nói lại' }).click();
  await expect(page.getByPlaceholder('Nhập tin nhắn…')).toHaveValue('');
  await expect(check).toHaveCount(0);
  // the AI service is asked first, with the tutor's last message as a hint
  expect(asked.language).toBe('en');
  expect(asked.context?.length ?? 0).toBeGreaterThan(10);
});

test('chat: a correction can be read aloud and is scored by what the microphone heard', async ({ page }) => {
  await page.route('**/api/communication/chat', (route) => route.fulfill({ json: { reply: 'Good choice!', replyVi: 'Lựa chọn tốt!', feedback: { correction: 'I want to replace the furniture.', tip: 'Dùng "furniture", không phải "fur nature".' } } }));
  await page.route('**/api/speaking/transcribe', (route) => route.fulfill({ json: { transcript: 'I want to replace the fur nature.' } }));
  await page.route(/huggingface\.co|hf\.co/, (route) => route.abort());
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Mở chat với gia sư AI' }).click();

  await page.getByPlaceholder('Nhập tin nhắn…').fill('I want to replace the fur nature.');
  await page.getByRole('button', { name: /Gửi|Send/ }).last().click();
  await expect(page.getByText('Nên nói:')).toBeVisible({ timeout: 30_000 });

  await page.getByRole('button', { name: 'Đọc lại câu này' }).click();
  const panel = page.getByTestId('read-again');
  await expect(panel).toContainText('I want to replace the furniture.');
  await panel.getByRole('button', { name: 'Bấm để đọc' }).click();
  await expect(panel.getByRole('button', { name: /Dừng/ })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2500);
  await panel.getByRole('button', { name: /Dừng/ }).click();

  const result = page.getByTestId('read-again-result');
  await expect(result).toBeVisible({ timeout: 30_000 });
  await expect(result).toContainText('Máy nghe được: I want to replace the fur nature.');
  await expect(result).toContainText('furniture'); // names the word that was not caught
  await expect(result).toContainText('%');
  await panel.getByRole('button', { name: 'Đóng phần đọc lại' }).click();
  await expect(panel).toHaveCount(0);
});
