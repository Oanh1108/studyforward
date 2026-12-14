import { expect, test, type Page, type Route } from '@playwright/test';

// The tutor chat: saved conversations, a formatted answer, stopping it, editing and files. The tutor API is kept in
// memory here, so no AI quota is spent; the server's own logic is covered by its unit tests.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `tutor.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Tutor E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

interface Turn { conversationId?: string; text?: string; regenerate?: boolean; editIndex?: number; files?: { name: string; mimeType: string; data: string }[] }
const cors = { 'access-control-allow-origin': ORIGIN, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE' };
const REPLY = '## Khác nhau\n\n- **affect** là động từ\n- **effect** là danh từ\n\n| Từ | Loại |\n|---|---|\n| affect | verb |';

async function fakeTutor(page: Page) {
  const chats: { id: string; title: string; updatedAt: string; messages: Record<string, unknown>[] }[] = [];
  const turns: Turn[] = [];
  await page.route('**/api/tutor/**', async (route: Route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const path = new URL(request.url()).pathname.split('/api/tutor/')[1];
    const json = (data: unknown) => route.fulfill({ headers: cors, json: data });
    if (path === 'conversations') return json(chats.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })));
    if (path.startsWith('conversations/')) {
      const chat = chats.find((c) => c.id === path.split('/')[1])!;
      if (request.method() === 'PATCH') chat.title = (request.postDataJSON() as { title: string }).title;
      if (request.method() === 'DELETE') chats.splice(chats.indexOf(chat), 1);
      return json(chat);
    }
    const turn = request.postDataJSON() as Turn;
    turns.push(turn);
    let chat = chats.find((c) => c.id === turn.conversationId);
    if (!chat) {
      chat = { id: `c${chats.length + 1}`, title: turn.text ?? 'file', updatedAt: new Date().toISOString(), messages: [] };
      chats.unshift(chat);
    }
    if (turn.regenerate) while (chat.messages.at(-1)?.role === 'model') chat.messages.pop();
    else {
      if (turn.editIndex !== undefined) chat.messages.length = turn.editIndex;
      const attachments = turn.files?.map((f, i) => ({ id: `a${i}`, name: f.name, mimeType: f.mimeType }));
      chat.messages.push({ role: 'user', text: turn.text, attachments });
    }
    const start = { type: 'start', conversation: { id: chat.id, title: chat.title }, messages: [...chat.messages] };
    // "slow" never finishes, so that it can be stopped
    if (turn.text === 'slow') return new Promise<void>(() => {});
    chat.messages.push({ role: 'model', text: REPLY });
    return route.fulfill({
      headers: { ...cors, 'content-type': 'application/x-ndjson' },
      body: [start, { type: 'delta', text: REPLY }, { type: 'done', messages: chat.messages, xpEarned: 2 }].map((e) => JSON.stringify(e) + '\n').join(''),
    });
  });
  return turns;
}

async function openChat(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => { if (!/playVideo|pauseVideo|seekTo|YT\./.test(e.message)) problems.push(e.message); });
  const turns = await fakeTutor(page);
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Mở chat với gia sư AI' }).click();
  return { turns, problems, dialog: page.getByRole('dialog', { name: 'Chat với gia sư AI' }) };
}

test('a chat is kept in the list, formatted, and can be edited, renamed and deleted', async ({ page }, testInfo) => {
  const { turns, problems, dialog } = await openChat(page);
  await dialog.getByRole('button', { name: 'Phóng to' }).click();
  const history = dialog.getByRole('navigation', { name: 'Lịch sử trò chuyện' });
  await expect(history).toBeVisible();

  // an empty box offers talking, typing turns the same button into "send"
  await expect(dialog.getByRole('button', { name: 'Trò chuyện bằng giọng nói' })).toBeVisible();
  const box = dialog.getByRole('textbox', { name: 'Tin nhắn' });
  // attach, the box and the voice button share one line
  const mid = async (el: typeof box) => { const r = (await el.boundingBox())!; return r.y + r.height / 2; };
  for (const name of ['Đính kèm ảnh hoặc tệp', 'Trò chuyện bằng giọng nói']) {
    expect(Math.abs((await mid(box)) - (await mid(dialog.getByRole('button', { name }))))).toBeLessThan(4);
  }
  await page.screenshot({ path: testInfo.outputPath('composer.png'), animations: 'disabled' });
  await box.fill('affect hay effect');
  await box.press('Enter');
  await expect(dialog.getByRole('table')).toContainText('verb');
  await expect(dialog.getByRole('listitem').filter({ hasText: 'là động từ' }).locator('strong')).toHaveText('affect');
  await expect(history.getByRole('button', { name: 'affect hay effect', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('tutor-full.png'), animations: 'disabled' });

  await dialog.getByRole('button', { name: 'Tạo lại' }).click();
  await expect.poll(() => turns.at(-1)?.regenerate).toBe(true);
  await expect(dialog.getByRole('table')).toHaveCount(1);

  await dialog.getByRole('button', { name: 'Sửa tin nhắn này' }).click();
  await dialog.getByRole('textbox', { name: 'Sửa tin nhắn' }).fill('advise hay advice');
  await dialog.getByRole('button', { name: 'Lưu và gửi' }).click();
  await expect.poll(() => turns.at(-1)?.editIndex).toBe(0);
  await expect(dialog.getByTestId('message-user')).toHaveText(/advise hay advice/);

  await history.getByRole('button', { name: /Đổi tên/ }).click();
  await history.getByRole('textbox', { name: 'Tên cuộc trò chuyện' }).fill('Từ dễ nhầm');
  await history.getByRole('button', { name: 'Lưu tên' }).click();
  await expect(history.getByRole('button', { name: 'Từ dễ nhầm', exact: true })).toBeVisible();

  await history.getByRole('button', { name: 'Cuộc trò chuyện mới' }).click();
  await expect(dialog.getByRole('table')).toHaveCount(0);
  await history.getByRole('button', { name: 'Từ dễ nhầm', exact: true }).click();
  await expect(dialog.getByRole('table')).toHaveCount(1);

  await history.getByRole('button', { name: 'Xoá Từ dễ nhầm' }).click();
  await history.getByRole('button', { name: 'Xoá', exact: true }).click();
  await expect(history.getByRole('button', { name: 'Từ dễ nhầm', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('table')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('a file goes with the message, and a long answer can be stopped', async ({ page }, testInfo) => {
  const { turns, problems, dialog } = await openChat(page);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await dialog.getByTestId('chat-files').setInputFiles([{ name: 'de.png', mimeType: 'image/png', buffer: png }, { name: 'ghi-chu.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }]);
  const chosen = dialog.getByRole('list', { name: 'Tệp đính kèm' });
  await expect(chosen.getByRole('listitem')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Gửi' }).click();
  await expect(dialog.getByRole('table')).toBeVisible();
  expect(turns[0].files?.map((f) => f.name)).toEqual(['de.png', 'ghi-chu.txt']);
  await expect(dialog.getByRole('img', { name: 'de.png' })).toBeVisible();
  await expect(chosen).toHaveCount(0);

  const box = dialog.getByRole('textbox', { name: 'Tin nhắn' });
  await box.fill('slow');
  await box.press('Enter');
  await expect(dialog.getByTestId('tutor-answering')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('tutor-popup.png'), animations: 'disabled' });
  await dialog.getByRole('button', { name: 'Dừng trả lời' }).click();
  await expect(dialog.getByTestId('tutor-answering')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Trò chuyện bằng giọng nói' })).toBeVisible();
  expect(problems).toEqual([]);
});
