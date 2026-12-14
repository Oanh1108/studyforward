import { expect, test, type Page } from '@playwright/test';

// The study farm on its own page, /farm: reached from the focus playground and back, six plots show (two locked), the three tabs
// switch, and one full round works: buy seeds, sow, ripen, harvest, then sell one crop and feed the other to the character.
// Ripening uses the "Test +" button, so the scratch backend needs FARM_TEST_MODE=1 (the round is skipped without it).
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const headers = { Origin: 'http://localhost:3124' };
const email = `farm.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';

let token = '';
let user = '';
let testMode = false;

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Farm E2E', email, password } })).ok()).toBeTruthy();
  const login = await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers });
  const body = await login.json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
  const auth = { ...headers, Authorization: `Bearer ${token}` };
  expect((await request.post(`${API}/api/companion`, { data: { preset: 'girl1', name: 'Mochi' }, headers: auth })).ok()).toBeTruthy();
  testMode = (await (await request.get(`${API}/api/farm`, { headers: auth })).json()).farm.testMode;
});

async function openFarm(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => { if (!/playVideo|pauseVideo|seekTo|YT\./.test(e.message)) problems.push(`pageerror: ${e.message}`); }); // the YouTube player is not reachable offline
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  await page.goto('/farm', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/farm$/);
  await expect(page.getByTestId('plot-0')).toBeVisible();
  return problems;
}

test('the farm page shows its plots and tabs, and goes to the playground and back', async ({ page }) => {
  const problems = await openFarm(page);
  for (const slot of [0, 1, 2, 3]) await expect(page.getByTestId(`plot-${slot}`)).toHaveAttribute('data-stage', 'empty');
  for (const slot of [4, 5]) await expect(page.getByTestId(`plot-${slot}`)).toHaveAttribute('data-stage', 'locked');
  for (const name of ['Nông sản', 'Cửa hàng', 'Hạt giống']) {
    const tab = page.getByRole('tab', { name });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }
  await expect(page.getByText('Chưa có hạt giống')).toBeVisible();
  await page.getByRole('button', { name: 'Sân chơi tập trung' }).click();
  await expect(page).toHaveURL(/\/flights$/);
  await page.getByRole('link', { name: 'Nông trại' }).click();
  await expect(page.getByTestId('plot-0')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a full round: buy, sow, ripen, harvest, sell and feed', async ({ page }) => {
  test.skip(!testMode, 'the scratch backend needs FARM_TEST_MODE=1');
  const problems = await openFarm(page);
  const panel = page.getByRole('tabpanel');
  const plot = (slot: number) => page.getByTestId(`plot-${slot}`);

  await page.getByRole('tab', { name: 'Cửa hàng' }).click();
  const buy = page.getByRole('button', { name: 'Mua hạt Cà rốt' });
  await buy.click();
  await buy.click();
  await expect(panel.getByRole('region', { name: 'Hạt giống' }).getByText('Đang có 2')).toBeVisible();

  for (const slot of [0, 1]) {
    await plot(slot).getByRole('button').click();
    await panel.getByRole('button', { name: 'Gieo' }).click();
    await expect(plot(slot)).toHaveAttribute('data-stage', 'sprout');
  }
  for (const slot of [0, 1]) {
    await plot(slot).getByRole('button', { name: 'Test +' }).click();
    await expect(plot(slot)).toHaveAttribute('data-stage', 'growing');
    await plot(slot).getByRole('button', { name: 'Test +' }).click();
    await expect(plot(slot)).toHaveAttribute('data-stage', 'ripe');
    await plot(slot).getByRole('button', { name: 'Thu hoạch' }).click();
    await expect(plot(slot)).toHaveAttribute('data-stage', 'empty');
  }

  await page.getByRole('tab', { name: 'Nông sản' }).click();
  const carrots = panel.getByRole('listitem').filter({ hasText: 'bán được' });
  await carrots.getByRole('button', { name: 'Bán lấy Sao' }).click();
  await carrots.getByRole('button', { name: 'Cho nhân vật ăn' }).click();
  await expect(page.getByText('Nhân vật ăn ngon quá!')).toBeVisible();
  await expect(panel.getByText('Chưa có nông sản')).toBeVisible();
  expect(problems).toEqual([]);
});
