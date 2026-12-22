import { expect, test } from 'playwright/test';

const routes = [
  ['/', 'Janpol'],
  ['/work', 'Work'],
  ['/work/tallyo', 'Tallyo'],
  ['/work/queezy', 'Queezy'],
  ['/work/spillway', 'Spillway'],
  ['/work/wobbl', 'Wobbl'],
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
  for (const path of ['/lab', '/now', '/colophon', '/uses']) expect((await request.get(path)).status(), path).toBe(404);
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
  await page.goto('/work');
  const statuses = await page.locator('.row .status').allInnerTexts();
  expect(statuses.length).toBeGreaterThanOrEqual(5);
  for (const s of statuses) expect(s.trim()).toMatch(/shipped|in progress|experiment/i);
});

test('home is a text-only index and the imagery lives in the articles', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main img, main svg')).toHaveCount(0);
  for (const slug of ['tallyo', 'queezy', 'spillway', 'wobbl', 'mochi']) {
    await page.goto(`/work/${slug}`);
    await expect(page.locator('.story .hero .cv')).toBeVisible();
  }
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
      for (const path of ['/', '/work', '/work/spillway', '/notes']) {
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

test('Control+K opens the command menu', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+K');
  await expect(page.getByRole('dialog', { name: 'Command menu' })).toBeVisible();
});

test('Mochi demo matches the engine previews', async ({ page }) => {
  await page.goto('http://127.0.0.1:4321/work/mochi');
  await page.locator('.d-mochi').scrollIntoViewIfNeeded();
  const total = page.locator('.mc-total dd');
  for (const [price, safe] of [['900', '₱4,585.50'], ['2500', '₱2,985.50'], ['6000', '−₱514.50']]) {
    await page.locator(`[data-price="${price}"]`).click();
    await expect(total).toHaveText(safe);
  }
  await page.locator('[data-price="2500"]').click();
  await expect(page.locator('.mc-verdict p')).toContainText('It fits on Sat, Nov 28 (in 3 days)');
});

test('Quick Look closed mid-open reverses, and repeat presses are harmless', async ({ page }) => {
  await page.goto('/');
  await page.locator('a.piece').first().evaluate(a => dispatchEvent(new CustomEvent('ql:open', { detail: a })));
  const dlg = page.locator('dialog.ql');
  await dlg.evaluate(d => {
    d.querySelector('.ql-body .cv').click();
    d.querySelector('.ql-body .cv').click();
  });
  await expect(dlg).toBeHidden();
  await page.keyboard.press('Tab');
  await page.locator('a.piece').first().focus();
  await page.keyboard.press(' ');
  await expect(dlg).toBeVisible();
});

test('story images expand by keyboard and click, and return focus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const slug of ['tallyo', 'queezy', 'wobbl']) {
    await page.goto(`/work/${slug}`);
    const img = page.locator('.story .fig img[role="button"]').first();
    await img.focus();
    await page.keyboard.press('Enter');
    const big = page.locator('dialog.zm img');
    await expect(big).toBeVisible();
    expect((await big.boundingBox()).width, slug).toBeGreaterThan((await img.boundingBox()).width);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.zm')).toBeHidden();
    await expect(img).toBeFocused();
    await img.click();
    await big.click();
    await expect(page.locator('dialog.zm')).toBeHidden();
    await expect(img).toBeVisible();
  }
});
