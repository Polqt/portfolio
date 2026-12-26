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

test('the command menu groups the full list, and arrows wrap around it', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  const items = page.locator('.cmd li:not([hidden])');
  const heading = () => page.locator('.cmd li[data-section]').first().evaluate(li => getComputedStyle(li, '::before').content);
  expect(await heading()).toContain('Go to');
  await page.keyboard.press('ArrowUp');
  await expect(items.last()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(items.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.type('e');
  expect(await heading()).toBe('none');
});

test('status is communicated with text, not colour alone', async ({ page }) => {
  await page.goto('/work');
  const statuses = await page.locator('main .status').allInnerTexts();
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

for (const [slug, name, late] of [['spillway', 'request', 5], ['tallyo', 'session', 5]]) {
  test(`the ${name} story follows scrolling both ways without leaving the drawing`, async ({ page }) => {
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/work/${slug}`);
      const story = page.locator(`[data-${name}-story]`);
      const steps = story.locator('li');
      const count = await steps.count();
      for (const i of [...Array(count).keys(), 2, 0]) {
        await steps.nth(i).locator('strong').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await expect(story, `${width} step ${i}`).toHaveAttribute('data-step', String(i));
        await expect(story.locator('.view')).toBeInViewport({ ratio: 0.95 });
      }
      // Back at the start, later outcomes are hidden again.
      await expect(story.locator(`[data-from="${late}"]`).first()).toHaveCSS('opacity', '0');
    }
  });

  test(`the ${name} story is complete without script`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
    await page.goto(`/work/${slug}`);
    await expect(page.locator(`[data-${name}-story] [data-from="${late}"]`).first()).toHaveCSS('opacity', '1');
    await expect(page.locator(`[data-${name}-story] li`)).toHaveCount(6);
    await page.close();
  });
}

test.describe('on a touch screen', () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });

  // Real touch input through the browser, so touch-action and pointer capture are exercised too.
  const drag = async (page, dy, { steps = 12, wait = 16, rest = 0 } = {}) => {
    const cdp = await page.context().newCDPSession(page);
    const box = await page.locator('.ql-grab').boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const send = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x, y: at }] });
    await send('touchStart', y);
    for (let i = 1; i <= steps; i++) {
      await send('touchMove', y + (dy * i) / steps);
      await page.waitForTimeout(wait);
    }
    await page.waitForTimeout(rest);
    await send('touchEnd');
  };
  const top = page => page.locator('dialog.ql').evaluate(d => d.getBoundingClientRect().top);
  const open = async page => {
    await page.goto('/');
    await page.locator('a.piece').first().tap();
    await expect(page.locator('dialog.ql.sheet')).toBeVisible();
    let last = NaN;
    await expect.poll(async () => { const now = await top(page); const still = now === last; last = now; return still; }).toBe(true);
    return last;
  };

  test('tapping a project opens a sheet, and its button goes to the story', async ({ page }) => {
    const y = await open(page);
    await expect(page).toHaveURL(/:4321\/$/);
    expect(y).toBeGreaterThan(0);
    await expect(page.locator('.ql-cap a')).toBeInViewport({ ratio: 1 });
    await page.locator('.ql-cap a').tap();
    await expect(page).toHaveURL(/\/work\//);
  });

  test('the sheet returns after a short drag and leaves after a long drag or a flick', async ({ page }) => {
    const ql = page.locator('dialog.ql');
    const rest = await open(page);
    await drag(page, 60, { rest: 150 });
    await expect.poll(async () => Math.abs((await top(page)) - rest)).toBeLessThan(1);
    await expect(ql).toBeVisible();
    await drag(page, -120, { rest: 150 });
    await expect.poll(async () => Math.abs((await top(page)) - rest)).toBeLessThan(1);
    await drag(page, 380, { rest: 150 });
    await expect(ql).toBeHidden();
    await open(page);
    await drag(page, 110, { steps: 4, wait: 4 });
    await expect(ql).toBeHidden();
  });

  test('the sheet closes from its handle, the space above it and Escape, then opens again', async ({ page }) => {
    const ql = page.locator('dialog.ql');
    await open(page);
    await page.locator('.ql-grab').tap();
    await expect(ql).toBeHidden();
    await open(page);
    await page.touchscreen.tap(180, 20);
    await expect(ql).toBeHidden();
    await open(page);
    await page.keyboard.press('Escape');
    await expect(ql).toBeHidden();
    await page.locator('a.piece').nth(1).tap();
    await expect(ql).toBeVisible();
  });

  test('turning the screen with the sheet open measures it again', async ({ page }) => {
    await open(page);
    await page.setViewportSize({ width: 740, height: 360 });
    await expect(page.locator('dialog.ql')).toHaveAttribute('data-scrolls', '');
    const shown = 360 - (await top(page));
    await drag(page, shown * 0.65, { rest: 150 });
    await expect(page.locator('dialog.ql')).toBeHidden();
  });

  test('with reduced motion a sheet on its way out can still be caught', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const state = await page.locator('dialog.ql').evaluate(async d => {
      const grab = d.querySelector('.ql-grab');
      const send = type =>
        grab.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerId: 7, clientY: d.getBoundingClientRect().top + 9 }),
        );
      // Dismissed twice: the first fade must not close it after the catch either.
      grab.click();
      await new Promise(r => setTimeout(r, 40));
      grab.click();
      await new Promise(r => setTimeout(r, 40));
      send('pointerdown');
      await new Promise(r => setTimeout(r, 400));
      send('pointerup');
      return { open: d.open, opacity: getComputedStyle(d).opacity };
    });
    expect(state).toEqual({ open: true, opacity: '1' });
  });
});

test('on a laptop with a touch screen a tap opens the sheet and a mouse click opens the story', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, hasTouch: true });
  // Touch emulation reports a coarse main pointer; such a laptop reports its trackpad.
  await page.addInitScript(() => {
    const real = matchMedia.bind(window);
    window.matchMedia = q => (/pointer: *fine/.test(q) ? real('all') : real(q));
  });
  await page.goto('/');
  await page.locator('a.piece').first().tap();
  await expect(page.locator('dialog.ql.sheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.ql')).toBeHidden();
  await page.locator('a.piece').first().click();
  await expect(page).toHaveURL(/\/work\//);
  await page.close();
});

test('the request story ends with the token on its way to the ledger', async ({ page }) => {
  await page.goto('/work/spillway');
  const story = page.locator('[data-request-story]');
  await story.locator('li').last().locator('strong').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(story).toHaveAttribute('data-step', '5');
  await expect
    .poll(() => story.locator('.token').evaluate(t => t.getAttribute('transform').match(/-?[\d.]+/g).map(n => Math.round(n))))
    .toEqual([170, 184]);
});

test('a second quick press does not cancel the late answer', async ({ page }) => {
  await page.goto('/');
  const said = await page.locator('.ms button').evaluate(async btn => {
    const seen = [];
    new MutationObserver(() => seen.push(btn.nextElementSibling.textContent)).observe(btn.nextElementSibling, { childList: true });
    btn.click();
    await new Promise(r => setTimeout(r, 80));
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return seen;
  });
  expect(said).toEqual(['That was on time.', 'That was 200 ms late. Press again.']);
});

test('200 milliseconds answers late, then on time', async ({ page }) => {
  await page.goto('/');
  const took = () =>
    page.locator('.ms button').evaluate(
      btn =>
        new Promise(done => {
          const tip = btn.nextElementSibling;
          const start = performance.now();
          new MutationObserver((_, mo) => {
            mo.disconnect();
            done({ ms: performance.now() - start, text: tip.textContent });
          }).observe(tip, { childList: true });
          btn.click();
        }),
    );
  const late = await took();
  expect(late.ms).toBeGreaterThan(190);
  expect(late.text).toContain('200 ms late');
  const prompt = await took();
  expect(prompt.ms).toBeLessThan(50);
  expect(prompt.text).toContain('on time');
});

test('a quick press on a project still has a cover to grow into the story', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const row = page.locator('a.piece').first();
  const name = `cover-${(await row.getAttribute('href')).split('/').pop()}`;
  await page.evaluate(() => addEventListener('click', e => e.preventDefault()));
  await row.click();
  await expect(page.locator('.peek .cv')).toHaveCSS('view-transition-name', name);
});

test('stories end on the next side quest', async ({ page }) => {
  await page.goto('/work/spillway');
  await expect(page.locator('.next')).toContainText('Next side quest:');
});

test('the work page shows every cover in the bento and each cell opens its story', async ({ page }) => {
  await page.goto('/work');
  const cells = page.locator('.bento a.cell');
  await expect(cells).toHaveCount(5);
  await expect(cells.locator('.cv')).toHaveCount(5);
  await cells.first().focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/work\/tallyo\/?$/);
});

test('light follows the mouse over artwork and leaves with it', async ({ page }) => {
  await page.goto('/work');
  const cell = page.locator('.bento a.cell').first();
  await cell.hover();
  await page.mouse.move(500, 500);
  await expect(cell).toHaveAttribute('data-lit', '');
  await page.mouse.move(5, 5);
  await expect(cell).not.toHaveAttribute('data-lit');
});

test('reduced motion turns off the light, the orbit and the text reveal', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4321/work');
  const cell = page.locator('.bento a.cell').first();
  await cell.hover();
  await expect(cell.locator('.light.sheen')).toBeHidden();
  await page.goto('http://127.0.0.1:4321/work/spillway');
  for (const s of ['.orbit .o', '.tagline .w']) {
    expect(await page.locator(s).first().evaluate((el) => getComputedStyle(el).animationName), s).toBe('none');
  }
  await ctx.close();
});

test('the orbit can be stopped', async ({ page }) => {
  await page.goto('/work/spillway');
  const state = () => page.locator('.orbit .o').first().evaluate((el) => getComputedStyle(el).animationPlayState);
  expect(await state()).toBe('running');
  await page.getByLabel('Hold still').focus();
  await page.keyboard.press('Space');
  expect(await state()).toBe('paused');
});

test('orbit labels clear the centre and the screen edge at every angle', async ({ browser }) => {
  for (const width of [320, 375, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:4321/work/spillway');
    const bad = await page.evaluate(() => {
      const out = [];
      const c = document.querySelector('.ring code').getBoundingClientRect();
      for (const o of document.querySelectorAll('.orbit .o')) {
        const [a] = o.getAnimations();
        a.pause();
        for (let t = 0; t < 48000; t += 500) {
          a.currentTime = t;
          const r = o.getBoundingClientRect();
          const hit = r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top;
          if (hit || r.left < 0 || r.right > innerWidth) out.push(`${o.textContent} at ${t}`);
        }
      }
      return out;
    });
    expect(bad, `${width}px`).toEqual([]);
    await ctx.close();
  }
});

test('a story tagline is one readable sentence to assistive tech', async ({ page }) => {
  await page.goto('/work/spillway');
  await expect(page.locator('.tagline .sr-only')).toHaveText(/^Self-hosted LLM gateway in one Go binary\./);
  await expect(page.locator('.tagline > [aria-hidden="true"], .tagline [aria-hidden="true"]').first()).toBeVisible();
});
