import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Waits until React has attached to the demo, so typing is not lost to a page that is still hydrating. */
const hydrated = (page: Page) =>
  page.waitForFunction(() => {
    const el = document.querySelector('#demo textarea');
    return !!el && Object.keys(el).some((k) => k.startsWith('__reactProps'));
  });

const setTheme = (page: Page, theme: 'light' | 'dark') =>
  page.addInitScript((t) => localStorage.setItem('theme', t), theme);

test.describe('landing page', () => {
  test('has the right title, a keyword-bearing h1 and every section', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/TOEIC/);
    await expect(page.locator('h1')).toContainText('Học tiếng Anh và luyện nghe TOEIC');
    for (const id of ['demo', 'how', 'features', 'faq']) await expect(page.locator(`#${id}`)).toBeAttached();
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  });

  test('does not scroll sideways', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('legal pages exist and the footer links to them', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Chính sách bảo mật' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Điều khoản' })).toBeVisible();
    for (const [path, heading] of [['/privacy', 'Chính sách bảo mật'], ['/terms', 'Điều khoản sử dụng']] as const) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveText(heading);
    }
  });

  test('the terms page states that TOEIC is a trademark of ETS', async ({ page }) => {
    await page.goto('/terms');
    await expect(page.getByText('TOEIC là nhãn hiệu của ETS').first()).toBeAttached();
  });
});

test.describe('vocabulary rail', () => {
  const rail = (page: Page) => page.locator('section[aria-labelledby="rail-title"] button');
  const railHydrated = (page: Page) =>
    page.waitForFunction(() => {
      const el = document.querySelector('section[aria-labelledby="rail-title"] button');
      return !!el && Object.keys(el).some((k) => k.startsWith('__reactProps'));
    });

  test('a card flips on click and shows its meaning', async ({ page }) => {
    await page.goto('/');
    await railHydrated(page);
    const card = rail(page).nth(4);
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    // a resting card is edge-on; it turns to face you first, and the rail re-spaces itself while it does
    await card.focus();
    await expect(card.locator('.lp-turn')).not.toHaveClass(/lp-rest/);
    await page.waitForTimeout(1000);
    // dispatch the click: the cards sway and the rail scrolls, so Playwright never sees the button as stable or in view
    await card.dispatchEvent('click');
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect(card).toContainText('lịch trình');
    await card.dispatchEvent('click');
    await expect(card).toHaveAttribute('aria-pressed', 'false');
  });

  test('only one card faces the visitor at a time; the rest rest edge-on', async ({ page }) => {
    await page.goto('/');
    await railHydrated(page);
    await rail(page).nth(2).focus();
    await expect(page.locator('section[aria-labelledby="rail-title"] .lp-turn:not(.lp-rest)')).toHaveCount(1);
    await rail(page).nth(6).focus();
    await expect(page.locator('section[aria-labelledby="rail-title"] .lp-turn:not(.lp-rest)')).toHaveCount(1);
    await expect(rail(page).nth(6).locator('.lp-turn')).not.toHaveClass(/lp-rest/);
  });

  test('arrow keys move between cards and Enter flips', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard navigation is a desktop feature');
    await page.goto('/');
    await railHydrated(page);
    await rail(page).first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(rail(page).nth(1)).toBeFocused();
    await page.keyboard.press('End');
    await expect(rail(page).last()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(rail(page).last()).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('feature ring', () => {
  const hydratedRing = (page: Page) =>
    page.waitForFunction(() => {
      const el = document.querySelector('#features .fr-stage');
      return !!el && Object.keys(el).some((k) => k.startsWith('__reactProps'));
    });
  const front = (page: Page) => page.locator('#features .fr-item[aria-current="true"]:not([aria-hidden]) h3');

  test('arrows and dots turn the ring, and it does not turn by itself', async ({ page }) => {
    await page.goto('/');
    await hydratedRing(page);
    await expect(front(page)).toHaveText('Nghe chép TOEIC');
    await page.waitForTimeout(2000);
    await expect(front(page)).toHaveText('Nghe chép TOEIC');
    await page.getByRole('button', { name: 'Tính năng sau' }).click();
    await expect(front(page)).toHaveText('Sổ từ vựng có AI');
    await page.getByRole('button', { name: 'Tính năng trước' }).click();
    await page.getByRole('button', { name: 'Tính năng trước' }).click();
    await expect(front(page)).toHaveText('Lộ trình và tập trung');
    await page.getByRole('button', { name: 'Ôn tập ngắt quãng', exact: true }).click();
    await expect(front(page)).toHaveText('Ôn tập ngắt quãng');
  });

  test('all six features are readable once by assistive technology', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#features .fr-item:not([aria-hidden]) h3')).toHaveCount(6);
  });
});

test.describe('dictation demo', () => {
  test('marks a near-miss spelling as wrong and the rest as right', async ({ page }) => {
    await page.goto('/#demo');
    await hydrated(page);
    await page.getByLabel('Gõ lại câu bạn vừa nghe').fill('Where can I find the quater report');
    await page.getByRole('button', { name: /Kiểm tra/ }).click();
    const result = page.locator('#demo [aria-live]');
    await expect(result).toContainText('6/7 từ đúng');
    await expect(result).toContainText('quater');
  });

  test('accepts an exact answer ignoring case and punctuation', async ({ page }) => {
    await page.goto('/#demo');
    await hydrated(page);
    await page.getByLabel('Gõ lại câu bạn vừa nghe').fill('where can i find the QUARTERLY report');
    await page.getByRole('button', { name: /Kiểm tra/ }).click();
    await expect(page.locator('#demo [aria-live]')).toContainText('Chính xác');
  });

  test('"Câu khác" moves to the next sentence and clears the answer', async ({ page }) => {
    await page.goto('/#demo');
    await hydrated(page);
    const field = page.getByLabel('Gõ lại câu bạn vừa nghe');
    await field.fill('something');
    await page.getByRole('button', { name: /Câu khác/ }).first().click();
    await expect(page.locator('#demo')).toContainText('Câu 2 / 8');
    await expect(field).toHaveValue('');
  });

  test('the check button stays disabled until something is typed', async ({ page }) => {
    await page.goto('/#demo');
    await hydrated(page);
    await expect(page.getByRole('button', { name: /Kiểm tra/ })).toBeDisabled();
  });

  test('either offers to play the sentence or shows it to type, never a dead end', async ({ page }) => {
    await page.goto('/#demo');
    await hydrated(page);
    const play = page.getByRole('button', { name: /Nghe câu này|Đang đọc/ });
    const fallback = page.getByText(/chưa hỗ trợ giọng đọc|chưa cài giọng tiếng Anh/);
    await expect(play.or(fallback).first()).toBeVisible();
  });
});

test.describe('accessibility', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`no axe violations in ${theme} mode`, async ({ page }) => {
      await setTheme(page, theme);
      await page.goto('/');
      await page.waitForLoadState('load');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
    });
  }

  test('legal pages have no axe violations', async ({ page }) => {
    for (const path of ['/privacy', '/terms']) {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations.map((v) => `${path} ${v.id}`)).toEqual([]);
    }
  });
});

test.describe('conversion tracking and sign-in redirect', () => {
  test('the header button emits a cta_click event naming its position', async ({ page }) => {
    await page.addInitScript(() => {
      window.addEventListener('sf:track', (e) => {
        const prev = JSON.parse(sessionStorage.getItem('events') ?? '[]');
        prev.push((e as CustomEvent).detail);
        sessionStorage.setItem('events', JSON.stringify(prev));
      });
    });
    await page.goto('/');
    const menuButton = page.getByRole('button', { name: 'Mở menu' });
    const mobile = await menuButton.isVisible();
    if (mobile) await menuButton.click();
    await page.getByRole('link', { name: 'Bắt đầu học', exact: true }).click();
    await page.waitForURL('**/register');
    const events = await page.evaluate(() => JSON.parse(sessionStorage.getItem('events') ?? '[]'));
    expect(events).toContainEqual({ event: 'cta_click', props: { source: mobile ? 'header_mobile' : 'header' } });
  });

  test('a signed-in visitor is sent to the dashboard without the landing page showing', async ({ page }) => {
    const user = { id: 1, name: 'Linh Tran', email: 'linh@example.com', role: 'user', currentLanguage: 'en' };
    await page.addInitScript((u) => {
      localStorage.setItem('accessToken', 'demo');
      localStorage.setItem('user', JSON.stringify(u));
    }, user);
    await page.route(/\/api\//, async (route) => {
      const origin = route.request().headers()['origin'] ?? 'http://localhost:3123';
      const cors = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const body = route.request().url().includes('/api/auth/me') ? user : [];
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.classList.contains('lp-redirecting'))).toBe(true);
    await page.waitForURL('**/dashboard');
  });
});
