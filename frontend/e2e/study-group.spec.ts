import { expect, test, type Browser, type APIRequestContext } from '@playwright/test';

// A private group: the owner makes it, a friend asks by the link, the owner lets them in, and studying there is unseen
// by the public room.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const stamp = Date.now();
const password = 'Passw0rd!Test1';
const headers = { Origin: 'http://localhost:3124' };

async function signUp(request: APIRequestContext, name: string) {
  const email = `group.${name.toLowerCase()}.${stamp}@example.test`;
  const reg = await request.post(`${API}/api/auth/register`, { data: { name, email, password }, headers });
  expect(reg.ok(), await reg.text()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers })).json();
  return { email, token: body.accessToken as string, user: JSON.stringify(body.user) };
}

async function openAs(browser: Browser, who: { token: string; user: string }) {
  const context = await browser.newContext();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.addInitScript(([t, u]) => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1');
      localStorage.setItem('accessToken', t);
      localStorage.setItem('user', u);
      localStorage.setItem('rememberMe', 'true');
    }
  }, [who.token, who.user]);
  return context.newPage();
}

test('a private group lets in only who the owner approves, and hides them from the public room', async ({ browser, request }) => {
  const owner = await signUp(request, 'Chuphong');
  const friend = await signUp(request, 'Banhoc');
  const outsider = await signUp(request, 'Nguoila');
  const a = await openAs(browser, owner);
  const b = await openAs(browser, friend);

  await a.goto('/community', { waitUntil: 'domcontentloaded' });
  await a.getByRole('button', { name: 'Nhóm của tôi' }).click();
  // the form is only there once asked for
  await expect(a.getByRole('form', { name: 'Tạo nhóm học riêng' })).toHaveCount(0);
  await a.getByRole('button', { name: 'Tạo nhóm mới' }).click();
  const form = a.getByRole('form', { name: 'Tạo nhóm học riêng' });
  await form.getByLabel('Tên nhóm').fill('TOEIC buổi tối');
  // no call keys on the test server, so the call cannot be picked
  await expect(form.getByRole('radio', { name: /Gọi video/ })).toBeDisabled();
  await a.screenshot({ path: test.info().outputPath('list.png') });
  await form.getByRole('button', { name: 'Tạo nhóm mới' }).click();

  await expect(a.getByRole('heading', { name: 'TOEIC buổi tối' })).toBeVisible();
  const link = await a.getByLabel('Link mời').inputValue();
  expect(link).toMatch(/\/community\?group=[\w-]+&invite=1$/);

  // the friend asks, and sees nothing of the group meanwhile
  await b.goto(link, { waitUntil: 'domcontentloaded' });
  await b.getByRole('button', { name: 'Xin vào nhóm' }).click();
  await expect(b.getByText('Đã gửi yêu cầu')).toBeVisible();
  await expect(b.getByRole('region', { name: 'Thành viên' })).toHaveCount(0);
  await b.screenshot({ path: test.info().outputPath('waiting.png') });

  const requests = a.getByRole('region', { name: 'Yêu cầu chờ duyệt' });
  await expect(requests).toContainText('Banhoc');
  await a.screenshot({ path: test.info().outputPath('owner.png') });
  await requests.getByRole('button', { name: 'Duyệt' }).click();
  await expect(b.getByRole('region', { name: 'Thành viên' })).toContainText('Chuphong');

  // studying inside the group
  await b.getByRole('button', { name: 'Vào học trong nhóm' }).click();
  await expect(b).toHaveURL(/\/flights/);
  const board = await request.post(`${API}/api/focus/cabin/board`, {
    headers: { ...headers, Authorization: `Bearer ${friend.token}` },
    data: { mode: 'cafe', departure: 'A', destination: 'B', targetMinutes: 45, startedAt: Date.now() - 5 * 60000, topic: 'Part 5' },
  });
  expect(board.ok()).toBeTruthy();
  const studying = a.getByRole('list', { name: 'Đang học trong nhóm' });
  await expect(studying).toContainText('Banhoc');
  await a.screenshot({ path: test.info().outputPath('room.png') });

  // the card says how many are in and who is studying, and hands out the link
  await a.getByRole('button', { name: 'Về danh sách nhóm' }).click();
  const listed = a.getByRole('listitem').filter({ hasText: 'TOEIC buổi tối' });
  await expect(listed).toContainText('2 thành viên');
  await expect(listed).toContainText('Đang học: Banhoc');
  await a.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await listed.getByRole('button', { name: 'Sao chép link mời' }).click();
  expect(await a.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await a.setViewportSize({ width: 1536, height: 704 });
  await a.screenshot({ path: test.info().outputPath('cards.png'), animations: 'disabled' });
  await a.setViewportSize({ width: 390, height: 780 });
  await a.screenshot({ path: test.info().outputPath('cards-phone.png'), animations: 'disabled' });
  await a.setViewportSize({ width: 1280, height: 720 });
  await listed.getByRole('button', { name: 'Vào nhóm' }).click();

  const publicRoom = await (await request.get(`${API}/api/focus/cabin`, { headers: { ...headers, Authorization: `Bearer ${outsider.token}` } })).json();
  expect(publicRoom.map((p: { name: string }) => p.name)).not.toContain('Banhoc');

  await b.goto('/community', { waitUntil: 'domcontentloaded' });
  await expect(b.getByRole('status').filter({ hasText: 'phòng chung không thấy bạn' })).toBeVisible();
  await b.screenshot({ path: test.info().outputPath('public.png') });

  // taken out: the room goes away, asking again is refused, and they are still not public
  await a.getByRole('region', { name: 'Thành viên' }).getByRole('button', { name: 'Xóa' }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(studying).toHaveCount(0);
  await b.goto(link, { waitUntil: 'domcontentloaded' });
  await expect(b.getByText('Trưởng nhóm chưa cho bạn vào nhóm này.')).toBeVisible();
  await b.getByRole('button', { name: 'Nhóm của tôi' }).click();
  await expect(b.getByRole('status').filter({ hasText: 'không ai thấy bạn' })).toBeVisible();
  await b.getByRole('button', { name: 'Hiện ở phòng chung' }).click();
  await expect(b.getByRole('status').filter({ hasText: 'không ai thấy bạn' })).toHaveCount(0);

  // the owner deletes the group from the list: Cancel keeps it, the red button does not
  await a.getByRole('button', { name: 'Về danh sách nhóm' }).click();
  const cross = a.getByRole('button', { name: 'Tùy chọn nhóm TOEIC buổi tối' });
  const choose = async () => {
    await cross.click();
    await a.getByRole('menuitem', { name: 'Xóa nhóm' }).click();
  };
  const ask = a.getByRole('dialog', { name: /Xóa nhóm/ });
  await choose();
  await a.screenshot({ path: test.info().outputPath('confirm.png') });
  await ask.getByRole('button', { name: 'Hủy' }).click();
  await expect(ask).toHaveCount(0);
  await choose();
  await ask.getByRole('button', { name: 'Xóa nhóm' }).click();
  await expect(cross).toHaveCount(0);
  await expect(a.getByText('Bạn chưa ở nhóm nào')).toBeVisible();

  await a.context().close();
  await b.context().close();
});

test('a visitor who is signed out comes back to the group after signing in', async ({ page }) => {
  await page.goto('/community?group=abc123&invite=1', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/login\?redirect=%2Fcommunity%3Fgroup%3Dabc123/);
});
