import { expect, test } from '@playwright/test';

// The free study space remembers a pasted YouTube link, accepts shorts/live links, and forgets the link once the box is emptied.
test.skip(process.env.E2E_MODE !== 'classic', 'needs a classic-mode build');

const API = process.env.E2E_API ?? 'http://localhost:3999';
const email = `focuslink.e2e.${Date.now()}@example.test`;
const password = 'Passw0rd!Test1';
let token = '';
let user = '';

test.beforeAll(async ({ request }) => {
  expect((await request.post(`${API}/api/auth/register`, { data: { name: 'Link E2E', email, password } })).ok()).toBeTruthy();
  const body = await (await request.post(`${API}/api/auth/login`, { data: { email, password, rememberMe: true }, headers: { Origin: 'http://localhost:3124' } })).json();
  token = body.accessToken;
  user = JSON.stringify(body.user);
});

test('shorts and live links are accepted; an emptied box is forgotten after a reload', async ({ page }) => {
  await page.addInitScript(([t, u]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('accessToken', t); localStorage.setItem('user', u); localStorage.setItem('rememberMe', 'true'); } }, [token, user]);
  const openFree = async () => {
    await page.goto('/flights', { waitUntil: 'domcontentloaded' });
    // the page may open straight into the space it was last in
    if (!(await page.locator('#free-yt-input').isVisible().catch(() => false))) await page.getByRole('button', { name: /Tự do/ }).or(page.getByRole('link', { name: /Tự do/ })).first().click({ timeout: 10_000 }).catch(() => {});
    await expect(page.locator('#free-yt-input')).toBeVisible();
  };
  const input = () => page.locator('#free-yt-input');
  const bad = page.getByText('Link YouTube chưa đúng định dạng.');

  await openFree();
  for (const url of ['https://www.youtube.com/shorts/WCHYVu_7SPs', 'https://www.youtube.com/live/WCHYVu_7SPs?si=x']) {
    await input().fill(url);
    await expect(bad).toHaveCount(0);
  }
  await input().fill('https://youtu.be/WCHYVu_7SPs');
  await openFree();
  await expect(input()).toHaveValue('https://youtu.be/WCHYVu_7SPs'); // remembered

  await input().fill('');
  await openFree();
  await expect(input()).toHaveValue(''); // forgotten
});
