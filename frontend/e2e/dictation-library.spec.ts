import { expect, test } from '@playwright/test';

// The YouTube library on the dictation page: the practice-kind choice sits with the videos it applies to, a saved video that has
// not been started carries a mark, and the page ends clear of the chat button.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const ORIGIN = 'http://localhost:3124';
const email = `dlib.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Lib E2E', email, password }, headers: { Origin: ORIGIN } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: ORIGIN } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
  // a library video (How to introduce yourself) saved but never started
  const segments = [0, 1, 2].map((i) => ({ id: `s${i}`, startTime: i * 3, endTime: i * 3 + 3, text: `Sentence number ${i}.` }));
  const saved = await request.post(`${API}/api/media/youtube`, {
    headers: { Authorization: `Bearer ${token}`, Origin: ORIGIN },
    data: { youtubeVideoId: 'I_tRSrPru94', title: 'How to introduce yourself', transcriptData: JSON.stringify(segments) },
  });
  expect(saved.ok()).toBeTruthy();
  // another one, started: one of its three sentences is done
  const started = await request.post(`${API}/api/media/youtube`, {
    headers: { Authorization: `Bearer ${token}`, Origin: ORIGIN },
    data: { youtubeVideoId: 'wUF33157hYI', title: 'Talking about likes and dislikes', transcriptData: JSON.stringify(segments), scoreCorrect: 1, scoreTotal: 1 },
  });
  expect(started.ok()).toBeTruthy();
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
});

async function openLibrary(page: import('@playwright/test').Page) {
  await page.goto('/dictation', { waitUntil: 'domcontentloaded' });
  await page.getByRole('tab', { name: 'YouTube' }).click();
  await expect(page.getByRole('group', { name: 'Trình độ và danh sách đã lưu' })).toBeVisible({ timeout: 20_000 });
}

test('the practice kind sits in the filter toolbar, in the quiet selected style', async ({ page }) => {
  await openLibrary(page);
  const kind = page.getByRole('group', { name: 'Mở video để' });
  await expect(kind).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chọn một video để luyện' })).toHaveCount(0); // one toolbar, no generic heading row
  const kindBox = (await kind.boundingBox())!;
  const filters = (await page.getByRole('group', { name: 'Trình độ và danh sách đã lưu' }).boundingBox())!;
  const grid = (await page.locator('ul').filter({ has: page.getByRole('button', { name: /How to introduce yourself/ }) }).first().boundingBox())!;
  // the choice shares the filters' toolbar (not a row of its own), and the videos come after it
  expect(Math.abs(kindBox.y - filters.y)).toBeLessThan(80);
  expect(grid.y).toBeGreaterThan(kindBox.y + kindBox.height);

  await kind.getByRole('button', { name: 'Shadowing' }).click();
  await expect(kind.getByRole('button', { name: 'Shadowing' })).toHaveAttribute('aria-pressed', 'true');
  await expect(kind.getByRole('button', { name: 'Chép chính tả' })).toHaveAttribute('aria-pressed', 'false');
  // the choice is not a filled button: only actions are
  const bg = await kind.getByRole('button', { name: 'Shadowing' }).evaluate((el) => getComputedStyle(el).backgroundColor);
  const brand = await page.evaluate(() => { const probe = document.createElement('i'); probe.style.backgroundColor = 'var(--brand)'; document.body.append(probe); const c = getComputedStyle(probe).backgroundColor; probe.remove(); return c; });
  expect(bg).not.toBe(brand);
  await expect(page.getByRole('button', { name: /Tạo bài từ YouTube/ }).first()).toBeVisible();
});

test('a saved video that was never started carries a mark', async ({ page }) => {
  await openLibrary(page);
  const card = page.getByRole('button', { name: /How to introduce yourself/ }).first();
  await expect(card.getByTestId('saved-mark')).toBeVisible({ timeout: 15_000 });
  await expect(card).toContainText('Đã lưu'); // said in words too, in place of the series name the group heading already gives
  await expect(page.getByRole('heading', { name: 'BBC Easy English Conversations' })).toBeVisible();
});

test('the continue banner has a visible progress track beside the count, and a filled button', async ({ page }) => {
  await openLibrary(page);
  const banner = page.getByRole('group', { name: 'Học tiếp' });
  await expect(banner).toBeVisible({ timeout: 15_000 });
  const track = banner.getByRole('progressbar');
  const box = (await track.boundingBox())!;
  expect(box.width).toBeGreaterThan(120); // a track you can see, not a stub
  const track_bg = await track.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(track_bg).not.toBe('rgba(0, 0, 0, 0)');
  await expect(banner).toContainText('/3 câu');
  const bg = await banner.getByRole('button', { name: /Học tiếp/ }).evaluate((el) => getComputedStyle(el).backgroundColor);
  const brand = await page.evaluate(() => { const probe = document.createElement('i'); probe.style.backgroundColor = 'var(--brand)'; document.body.append(probe); const c = getComputedStyle(probe).backgroundColor; probe.remove(); return c; });
  expect(bg).toBe(brand);
});

test('the last row of videos can be scrolled clear of the chat button', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openLibrary(page);
  const last = page.getByRole('button', { name: /^.*$/ }).filter({ has: page.locator('img') }).last();
  await last.scrollIntoViewIfNeeded();
  await page.evaluate(() => { document.querySelectorAll('*').forEach((el) => { if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight; }); window.scrollTo(0, document.body.scrollHeight); });
  const fab = (await page.getByRole('button', { name: 'Mở chat với gia sư AI' }).boundingBox())!;
  const row = (await last.boundingBox())!;
  const overlaps = row.y + row.height > fab.y && row.y < fab.y + fab.height && row.x + row.width > fab.x;
  expect(overlaps).toBe(false);
});

test('the source choice sits in the toolbar of the list it filters, under the page modes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openLibrary(page);
  const modes = page.getByRole('tablist', { name: 'Chế độ luyện nghe' });
  const sources = page.getByRole('tablist', { name: 'Nguồn bài nghe chép' });
  const m = (await modes.boundingBox())!;
  const s = (await sources.boundingBox())!;
  const f = (await page.getByRole('group', { name: 'Trình độ và danh sách đã lưu' }).boundingBox())!;
  expect(s.y).toBeGreaterThanOrEqual(m.y + m.height); // below the page modes
  expect(Math.abs((s.y + s.height / 2) - (f.y + f.height / 2))).toBeLessThan(30); // on one line with the level filters

  const thumb = sources.getByRole('tab', { name: 'YouTube' });
  await expect(thumb).toHaveAttribute('aria-selected', 'true');
  const [thumbBg, trackBg] = await Promise.all([thumb.evaluate((el) => getComputedStyle(el).backgroundColor), sources.evaluate((el) => getComputedStyle(el).backgroundColor)]);
  expect(thumbBg).not.toBe(trackBg);
});

test('the level is a tag on the thumbnail, and the group heading outranks the card titles', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openLibrary(page);
  const card = page.getByRole('button', { name: /How to introduce yourself/ }).first();
  const img = (await card.locator('img').boundingBox())!;
  const tag = (await card.getByText('A1', { exact: true }).boundingBox())!;
  expect(tag.y).toBeGreaterThan(img.y);
  expect(tag.y + tag.height).toBeLessThanOrEqual(img.y + img.height + 1); // inside the picture, not in the footer

  const sizes = await Promise.all([
    page.getByRole('heading', { name: 'BBC Easy English Conversations' }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    card.getByText('How to introduce yourself').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ]);
  expect(sizes[0]).toBeGreaterThanOrEqual(sizes[1] + 3);
});

test('mistakes are still marked on the result screen after the lesson is opened again another day', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1536, height: 900 });
  const open = async () => {
    await openLibrary(page);
    await page.getByRole('button', { name: /How to introduce yourself/ }).first().click();
    await expect(page.locator('textarea')).toBeVisible({ timeout: 20_000 });
  };
  await open();
  await page.locator('textarea').fill('Sentence wrong');
  await page.locator('textarea').press('Enter');
  await expect(page.getByRole('button', { name: /Kết thúc và xem kết quả \(1 câu/ })).toBeVisible();

  // another day: the tab's own memory is gone, only what the browser keeps is left
  await page.evaluate(() => sessionStorage.clear());
  await open();
  await page.getByRole('button', { name: /Kết thúc và xem kết quả/ }).click();

  const row = page.locator('li').filter({ has: page.locator('[data-mistake]') });
  await expect(row).toHaveCount(1);
  // the speaker, the sentence and the score are level with one another
  // once the screen has stopped sliding up: boxes are read one after another
  await page.evaluate(() => Promise.all(document.getAnimations().filter((an) => an.effect?.getTiming().iterations !== Infinity).map((an) => an.finished)));
  const middle = async (l: import('@playwright/test').Locator) => { const b = (await l.boundingBox())!; return b.y + b.height / 2; };
  const line = await middle(row.locator('[data-mistake]').first());
  expect(Math.abs((await middle(row.locator('[data-score]'))) - line)).toBeLessThanOrEqual(2.5);
  expect(Math.abs((await middle(row.getByRole('button', { name: /Nghe lại/ }))) - line)).toBeLessThanOrEqual(2.5);
  await page.screenshot({ path: testInfo.outputPath('youtube-summary.png'), animations: 'disabled' });
  await expect(page.getByRole('progressbar', { name: 'Tiến độ cả bài' }).locator('xpath=..')).toContainText(/[0-9]+%/);
  await expect(page.getByText(/không tô màu được làm từ trước/)).toHaveCount(0);
  // going on and practising the wrong ones again are side by side
  const onward = (await page.getByRole('button', { name: /Học tiếp từ câu/ }).boundingBox())!;
  const again = (await page.getByRole('button', { name: /Luyện lại câu sai/ }).boundingBox())!;
  expect(Math.abs(onward.y - again.y)).toBeLessThan(3);

  // a run from before the typed text was kept: the screen says why there are no marks
  await page.evaluate(() => {
    Object.keys(localStorage).filter((k) => k.startsWith('dictation:youtube-answers:')).forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
  });
  await open();
  await page.getByRole('button', { name: /Kết thúc và xem kết quả/ }).click();
  await expect(page.getByText(/không tô màu được làm từ trước/)).toBeVisible();
  await expect(page.locator('[data-mistake]')).toHaveCount(0);
});
