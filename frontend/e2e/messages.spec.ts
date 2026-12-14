import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// Two friends chat (text and a file), one reports a message, and the admin sees only that one.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const Origin = 'http://localhost:3124';
const stamp = Date.now();
const password = 'Passw0rd!Test1';

async function signIn(request: APIRequestContext, email: string, pass: string) {
  const res = await request.post(`${API}/api/auth/login`, { data: { email, password: pass, rememberMe: true }, headers: { Origin } });
  expect(res.ok(), await res.text()).toBeTruthy();
  const body = await res.json();
  return { email, id: body.user.id as number, token: body.accessToken as string, user: JSON.stringify(body.user), headers: { Authorization: `Bearer ${body.accessToken}`, Origin } };
}

async function signUp(request: APIRequestContext, name: string) {
  const email = `chat.${name.toLowerCase().replace(' ', '-')}.${stamp}@example.test`;
  const reg = await request.post(`${API}/api/auth/register`, { data: { name, email, password }, headers: { Origin } });
  expect(reg.ok(), await reg.text()).toBeTruthy();
  return signIn(request, email, password);
}

async function openAs(page: Page, who: { token: string; user: string }) {
  await page.addInitScript(([t, u]) => { localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); }, [who.token, who.user]);
  await page.setViewportSize({ width: 1536, height: 704 });
  await page.goto('/messages', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Tin nhắn', level: 1 })).toBeVisible();
}

test('friends chat, a message is reported, and only that one reaches the admin', async ({ browser, page, request }) => {
  const an = await signUp(request, 'Nguyen An');
  const binh = await signUp(request, 'Tran Binh');
  const stranger = await signUp(request, 'Le Stranger');
  const admin = await signIn(request, 'admin@gmail.com', 'admin@1008');

  await openAs(page, an);
  await page.getByRole('button', { name: 'Thêm bạn' }).click();
  await page.getByLabel('Email của bạn ấy').fill(binh.email);
  await page.getByRole('button', { name: 'Gửi lời mời' }).click();
  await expect(page.getByLabel('Email của bạn ấy')).toHaveCount(0);
  // not friends yet: no writing to each other
  const early = await request.post(`${API}/api/messaging/threads/${binh.id}`, { headers: an.headers, data: { text: 'sớm quá' } });
  expect(early.status()).toBe(403);

  const other = await browser.newContext({ baseURL: Origin });
  const second = await other.newPage();
  await openAs(second, binh);
  await second.getByRole('region', { name: 'Lời mời kết bạn' }).getByRole('button', { name: 'Chấp nhận' }).click();
  await expect(second.getByRole('region', { name: 'Lời mời kết bạn' })).toHaveCount(0);

  const list = page.getByRole('complementary', { name: 'Danh sách trò chuyện' });
  await list.getByRole('button', { name: /Tran Binh/ }).click();
  await page.getByRole('textbox', { name: 'Tin nhắn' }).fill('Tối nay học Part 5 cùng không?');
  await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Trò chuyện với Tran Binh' })).toContainText('Tối nay học Part 5 cùng không?');

  // the other side is told about it before opening the chat
  const theirs = second.getByRole('complementary', { name: 'Danh sách trò chuyện' });
  await expect(theirs.getByLabel('1 tin chưa đọc')).toBeVisible();
  await theirs.getByRole('button', { name: /Nguyen An/ }).click();
  const chat = second.getByRole('region', { name: 'Trò chuyện với Nguyen An' });
  await expect(chat).toContainText('Tối nay học Part 5 cùng không?');
  await expect(theirs.getByLabel('1 tin chưa đọc')).toHaveCount(0);
  // the sender learns it was read
  await expect(page.getByText(/Đã xem/)).toBeVisible();

  // a reply and a file arrive without reloading
  await second.getByRole('textbox', { name: 'Tin nhắn' }).fill('Được, 8 giờ nhé.');
  await second.getByRole('textbox', { name: 'Tin nhắn' }).press('Enter');
  await expect(page.getByText('Được, 8 giờ nhé.').last()).toBeVisible();
  await page.getByTestId('message-file').setInputFiles({ name: 'ghi-chu.txt', mimeType: 'text/plain', buffer: Buffer.from('Unit 1: at, in, on') });
  await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(chat.getByText('ghi-chu.txt')).toBeVisible();

  // someone else can neither read the chat nor its file
  const thread = await (await request.get(`${API}/api/messaging/threads/${binh.id}`, { headers: an.headers })).json();
  const fileId = thread.messages.find((m: { file?: { id: string } }) => m.file).file.id;
  expect((await request.get(`${API}/api/messaging/threads/${an.id}`, { headers: stranger.headers })).status()).toBe(403);
  expect((await request.get(`${API}/api/messaging/files/${fileId}`, { headers: stranger.headers })).ok()).toBeFalsy();
  expect((await request.get(`${API}/api/messaging/files/${fileId}`, { headers: admin.headers })).ok()).toBeFalsy();
  expect((await request.get(`${API}/api/messaging/admin/reports`, { headers: an.headers })).status()).toBe(403);

  await page.screenshot({ path: test.info().outputPath('chat.png'), animations: 'disabled' });
  // the composer stays on screen and clear of the floating tutor button; the page itself does not scroll
  const send = (await page.getByRole('button', { name: 'Gửi', exact: true }).boundingBox())!;
  expect(send.y + send.height).toBeLessThanOrEqual(704);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1);

  await chat.getByRole('listitem').filter({ hasText: 'Tối nay học Part 5' }).getByRole('button', { name: 'Báo cáo tin nhắn' }).click();
  await second.getByRole('button', { name: 'Báo cáo', exact: true }).click();
  await expect(chat.getByText(/Đã báo cáo/)).toBeVisible();

  const boss = await browser.newContext({ baseURL: Origin });
  const desk = await boss.newPage();
  await openAs(desk, admin);
  await desk.getByRole('button', { name: 'Bị báo cáo' }).click();
  const reports = desk.getByRole('dialog', { name: 'Tin nhắn bị báo cáo' });
  const mine = reports.getByRole('listitem').filter({ hasText: an.email });
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText('Tối nay học Part 5');
  await expect(reports).not.toContainText('8 giờ nhé');
  await desk.screenshot({ path: test.info().outputPath('reports.png'), animations: 'disabled' });
  await mine.getByRole('button', { name: 'Đã xử lý xong' }).click();
  await expect(mine).toHaveCount(0);
  await reports.getByRole('button', { name: 'Đóng' }).click();

  // an announcement reaches people who are not anyone's friend
  await desk.getByRole('button', { name: 'Thông báo' }).click();
  await desk.getByRole('textbox', { name: 'Nội dung thông báo' }).fill(`Bảo trì lúc 23 giờ (${stamp})`);
  await desk.getByRole('button', { name: 'Gửi cho tất cả' }).click();
  await expect(desk.getByRole('dialog')).toHaveCount(0);
  // sending to everyone does not fill the admin's own list with everyone
  await desk.reload({ waitUntil: 'domcontentloaded' });
  await expect(desk.getByText('Chưa có ai nhắn đến')).toBeVisible();
  await expect(desk.getByRole('complementary', { name: 'Danh sách trò chuyện' }).getByRole('listitem')).toHaveCount(0);
  const got = await (await request.get(`${API}/api/messaging/threads/${admin.id}`, { headers: stranger.headers })).json();
  expect(got.messages.some((m: { text: string; announcement: boolean }) => m.announcement && m.text.includes(String(stamp)))).toBeTruthy();

  // the other side of the app shows the unread badge, and unfriending closes the chat
  await second.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(second.getByRole('link', { name: /Tin nhắn/ }).first()).toContainText('1');
  await list.getByRole('button', { name: /Tran Binh/ }).click();
  await page.getByRole('button', { name: 'Huỷ kết bạn' }).click();
  await page.getByRole('button', { name: 'Huỷ kết bạn' }).last().click();
  await expect(list.getByRole('button', { name: /Tran Binh/ })).toHaveCount(0);
  expect((await request.post(`${API}/api/messaging/threads/${an.id}`, { headers: binh.headers, data: { text: 'còn đó không' } })).status()).toBe(403);

  await page.setViewportSize({ width: 390, height: 780 });
  await list.getByRole('button', { name: /Admin/ }).first().click();
  await expect(page.getByRole('textbox', { name: 'Tin nhắn' })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('phone.png'), animations: 'disabled' });

  await other.close();
  await boss.close();
});
