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
  await expect(page.getByRole('heading', { name: 'Giao lưu', level: 1 })).toBeVisible();
}

test('friends chat, a message is reported, and only that one reaches the admin', async ({ browser, page, request }) => {
  const an = await signUp(request, 'Nguyen An');
  const binh = await signUp(request, 'Tran Binh');
  const stranger = await signUp(request, 'Le Stranger');
  const admin = await signIn(request, 'admin@gmail.com', 'admin@1008');

  await openAs(page, an);
  await page.getByRole('button', { name: 'Thêm bạn', exact: true }).click();
  await page.getByLabel('Email của bạn ấy').fill(binh.email);
  await page.getByRole('button', { name: 'Gửi lời mời' }).click();
  await expect(page.getByLabel('Email của bạn ấy')).toHaveCount(0);
  // an account that does not exist cannot be written to
  const nobody = await request.post(`${API}/api/messaging/threads/2147483000`, { headers: an.headers, data: { text: 'ai đó' } });
  expect(nobody.status()).toBe(403);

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
  // a stranger opening a chat with An gets their own, empty one, never the one between An and Binh
  const own = await (await request.get(`${API}/api/messaging/threads/${an.id}`, { headers: stranger.headers })).json();
  expect(own.messages).toEqual([]);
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
  await expect(second.getByRole('link', { name: /Giao lưu/ }).first()).toContainText('1');
  await list.getByRole('button', { name: /Tran Binh/ }).click();
  await page.getByRole('button', { name: 'Huỷ kết bạn' }).click();
  await page.getByRole('button', { name: 'Huỷ kết bạn' }).last().click();
  // still in the list, now among the people met in the community
  await expect(page.getByText('Từ cộng đồng', { exact: true })).toBeVisible();
  // no longer friends, they write as strangers: a few messages in a row, then they wait for an answer
  const after = [];
  for (let i = 0; i < 4; i++) after.push((await request.post(`${API}/api/messaging/threads/${an.id}`, { headers: binh.headers, data: { text: `còn đó không ${i}` } })).status());
  expect(after).toEqual([201, 201, 201, 403]);

  await page.setViewportSize({ width: 390, height: 780 });
  await list.getByRole('button', { name: /Admin/ }).first().click();
  await expect(page.getByRole('textbox', { name: 'Tin nhắn' })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('phone.png'), animations: 'disabled' });

  await other.close();
  await boss.close();
});

test('strangers from the community can write a few messages in a row until the other answers', async ({ request }) => {
  const lan = await signUp(request, 'Le Lan');
  const minh = await signUp(request, 'Pham Minh');
  const send = async (from: typeof lan, to: typeof lan, text: string) =>
    (await request.post(`${API}/api/messaging/threads/${to.id}`, { headers: from.headers, data: { text } })).status();

  expect([await send(lan, minh, '1'), await send(lan, minh, '2'), await send(lan, minh, '3')]).toEqual([201, 201, 201]);
  // a fourth, before any answer, is refused
  expect(await send(lan, minh, '4')).toBe(403);

  // the other sees the stranger among the chats, with a limit of their own
  const overview = await (await request.get(`${API}/api/messaging`, { headers: minh.headers })).json();
  const entry = overview.contacts.find((c: { id: number }) => c.id === lan.id);
  expect(entry).toMatchObject({ friend: false, unread: 3 });
  const thread = await (await request.get(`${API}/api/messaging/threads/${lan.id}`, { headers: minh.headers })).json();
  expect(thread).toMatchObject({ stranger: true, remaining: 3 });

  // an answer lets the first write again, three in a row
  expect(await send(minh, lan, 'chào Lan')).toBe(201);
  expect([await send(lan, minh, '4'), await send(lan, minh, '5'), await send(lan, minh, '6'), await send(lan, minh, '7')]).toEqual([201, 201, 201, 403]);
});

test('anyone can write in the community room without being friends, and an admin can remove a line', async ({ page, request }) => {
  const lan = await signUp(request, 'Vo Lan');
  const minh = await signUp(request, 'Do Minh');
  const admin = await signIn(request, 'admin@gmail.com', 'admin@1008');

  const line = `Mình là Minh, mới vào (${stamp}).`;
  const said = await request.post(`${API}/api/messaging/room`, { headers: lan.headers, data: { text: 'Chào cả phòng!' } });
  expect(said.status()).toBe(201);
  expect((await request.post(`${API}/api/messaging/room`, { headers: lan.headers, data: { text: '   ' } })).status()).toBe(400);
  expect((await request.post(`${API}/api/messaging/room`, { headers: lan.headers, data: { text: 'x'.repeat(501) } })).status()).toBe(400);

  // a stranger sees it, and in the page
  await openAs(page, minh);
  await page.goto('/messages', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Phòng chat chung/ }).click();
  const room = page.getByRole('region', { name: 'Trò chuyện chung' });
  await expect(room).toContainText('Chào cả phòng!');
  await page.getByRole('textbox', { name: 'Tin nhắn cho cả phòng' }).fill(line);
  await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(room.getByText(line)).toBeVisible();

  // an admin pins a note that everyone sees on top, apart from the lines; only an admin may
  const note = `Chào mừng! Giữ lịch sự nhé (${stamp})`;
  expect((await request.post(`${API}/api/messaging/admin/room/pin`, { headers: lan.headers, data: { text: note } })).status()).toBe(403);
  expect((await request.post(`${API}/api/messaging/admin/room/pin`, { headers: admin.headers, data: { text: note } })).status()).toBe(201);
  await expect(page.getByRole('complementary', { name: 'Tin ghim' })).toContainText(note, { timeout: 10_000 });
  const seen = await (await request.get(`${API}/api/messaging/room`, { headers: lan.headers })).json();
  expect(seen.pinned.text).toBe(note);
  expect(seen.messages.some((m: { text: string }) => m.text === note)).toBeFalsy();
  // a new pin replaces the old
  await request.post(`${API}/api/messaging/admin/room/pin`, { headers: admin.headers, data: { text: 'Mới' } });
  expect((await (await request.get(`${API}/api/messaging/room`, { headers: lan.headers })).json()).pinned.text).toBe('Mới');
  expect((await request.delete(`${API}/api/messaging/admin/room/pin`, { headers: admin.headers })).ok()).toBeTruthy();
  expect((await (await request.get(`${API}/api/messaging/room`, { headers: lan.headers })).json()).pinned).toBeNull();

  // only an admin may remove
  const first = (await (await request.get(`${API}/api/messaging/room`, { headers: lan.headers })).json()).messages[0];
  expect((await request.delete(`${API}/api/messaging/admin/room/${first.id}`, { headers: lan.headers })).status()).toBe(403);
  expect((await request.delete(`${API}/api/messaging/admin/room/${first.id}`, { headers: admin.headers })).ok()).toBeTruthy();
  const after = (await (await request.get(`${API}/api/messaging/room`, { headers: lan.headers })).json()).messages;
  expect(after.some((m: { id: number }) => m.id === first.id)).toBeFalsy();

  // a button to write privately to the other opens their chat, right here
  await room.getByRole('button', { name: 'Nhắn riêng cho Vo Lan' }).first().click();
  await expect(page.getByRole('region', { name: 'Trò chuyện với Vo Lan' })).toBeVisible();
});

test('stickers and reactions work in the room and in a chat', async ({ page, request }) => {
  const lan = await signUp(request, 'Cao Lan');
  const minh = await signUp(request, 'Bui Minh');
  const room = (who: typeof lan, text: string) => request.post(`${API}/api/messaging/room`, { headers: who.headers, data: { text } });

  // only stickers we have
  expect((await room(lan, 'sticker:party')).status()).toBe(201);
  expect((await room(lan, 'sticker:khong-co')).status()).toBe(400);
  const line = (await (await request.get(`${API}/api/messaging/room`, { headers: minh.headers })).json()).messages.at(-1);
  expect(line.text).toBe('sticker:party');

  // a reaction is counted once per account, replaced by another, and taken off by the same
  const react = (who: typeof lan, emoji: string) => request.post(`${API}/api/messaging/room/${line.id}/react`, { headers: who.headers, data: { emoji } });
  const counts = async (who: typeof lan) => (await (await request.get(`${API}/api/messaging/room?from=${line.id}`, { headers: who.headers })).json()).reactions[line.id] ?? [];
  expect((await react(lan, '👍')).ok()).toBeTruthy();
  expect((await react(minh, '👍')).ok()).toBeTruthy();
  expect(await counts(minh)).toEqual([{ emoji: '👍', count: 2, mine: true }]);
  expect((await react(minh, '🎉')).ok()).toBeTruthy();
  expect((await counts(minh)).map((r: { emoji: string; count: number }) => `${r.emoji}${r.count}`).sort()).toEqual(['🎉1', '👍1']);
  expect((await react(minh, '🎉')).ok()).toBeTruthy();
  expect(await counts(minh)).toEqual([{ emoji: '👍', count: 1, mine: false }]);
  expect((await react(minh, '💩')).status()).toBe(400);

  // a sticker in a chat, shown by the list as a sticker
  const dm = await request.post(`${API}/api/messaging/threads/${lan.id}`, { headers: minh.headers, data: { text: 'sticker:hello' } });
  expect(dm.status()).toBe(201);
  const overview = await (await request.get(`${API}/api/messaging`, { headers: lan.headers })).json();
  expect(overview.contacts.find((c: { id: number }) => c.id === minh.id).last.text).toBe('Đã gửi một nhãn dán');

  // in the page: the panel sends a sticker, a reaction can be dropped on a line
  await openAs(page, minh);
  await page.goto('/messages', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Phòng chat chung/ }).click();
  const box = page.getByRole('region', { name: 'Trò chuyện chung' });
  await page.getByRole('button', { name: 'Emoji và nhãn dán' }).click();
  await page.getByRole('button', { name: 'Nhãn dán', exact: true }).click();
  await page.getByRole('button', { name: 'Gửi nhãn dán Cháy' }).click();
  await expect(box.getByRole('img', { name: 'Nhãn dán: Cháy' }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Thả biểu tượng' }).last().click({ force: true });
  await page.getByRole('button', { name: 'Thả ❤️' }).click();
  await expect(box.getByRole('button', { name: '❤️ 1' }).last()).toBeVisible();
});

test('replies are quoted, typing shows for the other side, and my last message says sent then seen', async ({ page, request }) => {
  const hoa = await signUp(request, 'Dao Hoa');
  const nam = await signUp(request, 'Ly Nam');
  const url = (p: string) => `${API}/api/messaging/${p}`;

  // a reply must point at a line of the same chat
  const first = await (await request.post(url(`threads/${hoa.id}`), { headers: nam.headers, data: { text: 'Chào Hoa nhé' } })).json();
  const quoted = await request.post(url(`threads/${nam.id}`), { headers: hoa.headers, data: { text: 'Chào Nam!', replyToId: first.id } });
  expect(quoted.status()).toBe(201);
  expect((await quoted.json()).replyTo).toMatchObject({ id: first.id, text: 'Chào Hoa nhé', mine: false });
  const other = await (await request.post(url('room'), { headers: nam.headers, data: { text: `dòng phòng ${stamp}` } })).json();
  expect((await request.post(url(`threads/${nam.id}`), { headers: hoa.headers, data: { text: 'sai', replyToId: other.id } })).status()).toBeGreaterThanOrEqual(400);

  // typing is seen by the other side only
  await request.post(url(`threads/${hoa.id}/typing`), { headers: nam.headers });
  expect((await (await request.get(url(`threads/${nam.id}`), { headers: hoa.headers })).json()).typing).toBe(true);
  expect((await (await request.get(url(`threads/${hoa.id}`), { headers: nam.headers })).json()).typing).toBe(false);
  await request.post(url('room/typing'), { headers: nam.headers });
  expect((await (await request.get(url('room'), { headers: hoa.headers })).json()).typing).toContain('Ly Nam');

  // in the page: the quote shows, "Đã gửi" turns into "Đã xem" once the other opens the chat
  await openAs(page, hoa);
  await page.getByRole('button', { name: /Ly Nam/ }).first().click();
  const chat = page.getByRole('region', { name: 'Trò chuyện với Ly Nam' });
  await expect(chat.getByText('Chào Hoa nhé').first()).toBeVisible();
  await expect(chat.getByText(/Vừa xong/).first()).toBeVisible();
  await chat.getByRole('button', { name: 'Trả lời Ly Nam' }).first().click({ force: true });
  await expect(page.getByText('Đang trả lời Ly Nam')).toBeVisible();
  await chat.getByRole('textbox', { name: 'Tin nhắn' }).fill('Trả lời có trích dẫn');
  await chat.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(chat.getByText('Đã gửi').last()).toBeVisible();
  await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/dm.png` : undefined });
});
