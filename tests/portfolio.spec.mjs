import { expect, test } from 'playwright/test';

const routes = [
  ['/', 'Janpol'],
  ['/work', 'Work'],
  ['/work/chrono', 'Chrono'],
  ['/work/queezy', 'Queezy'],
  ['/work/spillway', 'Spillway'],
  ['/work/wobbl', 'Wobbl'],
  ['/lab', 'Lab'],
  ['/now', 'Now'],
  ['/colophon', 'Colophon'],
  ['/notes', 'Notes'],
  ['/notes/convex-tanstack-experience', 'Convex'],
];

for (const [path, heading] of routes) {
  test(`${path} renders`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
    await expect(page.locator('body > header, body > footer, nav')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('legacy routes redirect and removed endpoints 404', async ({ page, request }) => {
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/work\/?$/);
  expect((await request.get('/api/spotify/now-playing')).status()).toBe(404);
});

test('unknown route renders the 404 page', async ({ page }) => {
  const res = await page.goto('/nope');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('not found');
});

test('theme toggle persists across reloads', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('theme'));
  await page.keyboard.press('Control+k');
  await page.keyboard.type('theme');
  await page.keyboard.press('Enter');
  const t = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(['light', 'dark']).toContain(t);
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(t);
});

test('command menu opens by keyboard, filters, and navigates', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  const dlg = page.getByRole('dialog', { name: 'Command menu' });
  await expect(dlg).toBeVisible();
  await page.keyboard.type('queezy');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/work\/queezy/);
  await page.keyboard.press('/');
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});

test('status is communicated with text, not colour alone', async ({ page }) => {
  await page.goto('/');
  const statuses = await page.locator('.piece .status').allInnerTexts();
  expect(statuses.length).toBe(5);
  for (const s of statuses) expect(s.trim()).toMatch(/shipped|in progress|experiment/i);
});

test('lab keyboard interactions work', async ({ page }) => {
  await page.goto('/lab');
  const chip = page.getByRole('slider');
  await chip.focus();
  await page.keyboard.press('ArrowRight');
  await expect(chip).toHaveAttribute('aria-valuenow', '2');
  await page.getByRole('tab', { name: 'Two' }).first().click();
  await expect(page.getByRole('tab', { name: 'Two' }).first()).toHaveAttribute('aria-selected', 'true');
});

test('reduced motion disables entrance animation', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4321/');
  const name = await page.locator('main > *').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(name).toBe('none');
  await ctx.close();
});

for (const [label, size] of [['mobile', { width: 375, height: 800 }], ['desktop', { width: 1440, height: 900 }]]) {
  for (const scheme of ['light', 'dark']) {
    test(`no horizontal overflow on ${label} ${scheme}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
      const page = await ctx.newPage();
      for (const path of ['/', '/work', '/work/spillway', '/lab', '/notes']) {
        await page.goto(`http://127.0.0.1:4321${path}`);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(over, path).toBeLessThanOrEqual(0);
      }
      await ctx.close();
    });
  }
}

test('homepage stays within a light JS budget', async ({ page }) => {
  let js = 0;
  page.on('response', async (r) => {
    if (r.url().endsWith('.js')) js += (await r.body()).length;
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(js).toBeLessThan(30_000);
});

test('Quick Look opens with Space on a cover and closes with Escape', async ({ page }) => {
  await page.goto('/');
  await page.locator('a.piece').first().focus();
  await page.keyboard.press('Space');
  const ql = page.locator('dialog.ql');
  await expect(ql).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ql).toBeHidden();
});

test('context menu on a cover offers Quick Look and keyboard navigation', async ({ page }) => {
  await page.goto('/');
  await page.locator('a.piece').nth(1).click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'Project actions' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('jump button opens the command menu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Jump to/ }).click();
  await expect(page.getByRole('dialog', { name: 'Command menu' })).toBeVisible();
});
