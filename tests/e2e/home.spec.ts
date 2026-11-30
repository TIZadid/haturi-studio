import { expect, test } from '@playwright/test';

test.describe('home', () => {
  test('sections appear in the handoff order', async ({ page }) => {
    await page.goto('/');
    const ids = await page.locator('main section[id]').evaluateAll((s) => s.map((n) => n.id));
    expect(ids).toEqual(['top', 'products', 'bento', 'problem', 'craft', 'wall', 'order']);
  });

  test('one product row per product folder, linking to its page', async ({ page }) => {
    const { globSync } = await import('tinyglobby');
    const { PRODUCT_GLOB } = await import('../../src/lib/product-schema');
    const ids = globSync(PRODUCT_GLOB, { cwd: 'src/content/products' }).map((f) => f.split('/')[0]).sort();
    await page.goto('/');
    const hrefs = await page.locator('#products a[data-product]').evaluateAll((a) => a.map((n) => n.getAttribute('href')));
    expect(hrefs.map((h) => h!.replace('/products/', '')).sort()).toEqual(ids);
  });

  test('craft section has the title and the pencil drawing', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#craft h2')).toHaveText('Haturi means hammer.');
    await expect(page.locator('#craft img[alt*="drawing"]')).toHaveCount(1);
  });

  test('how to order has three steps and a DM button', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#order [data-step]')).toHaveCount(3);
    await expect(page.locator('#order a[data-dm="instagram"]')).toBeVisible();
  });

  test('hero has the brand name as h1 and a DM button', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#top h1')).toHaveAccessibleName('Haturi Studio');
    await expect(page.locator('#top a[data-dm="instagram"]')).toBeVisible();
  });

  test('each hero photo fills its card frame', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2600);
    for (const panel of await page.locator('#top [data-hero-panel] .pcard__photo').all()) {
      const box = (await panel.boundingBox())!;
      const img = (await panel.locator('img').boundingBox())!;
      expect(img.height).toBeGreaterThanOrEqual(box.height - 1);
      expect(img.width).toBeGreaterThanOrEqual(box.width - 1);
    }
  });

  test('problem pile settles into a grid after scrolling through', async ({ page, isMobile }) => {
    test.skip(isMobile, 'pile animation is desktop only');
    await page.goto('/');
    await page.locator('#problem').scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 2400);
    await page.waitForTimeout(1500);
    const rotations = await page.locator('[data-pile-item]').evaluateAll((els) =>
      els.map((el) => new DOMMatrix(getComputedStyle(el).transform).b));
    expect(rotations).toHaveLength(6);
    rotations.forEach((b) => expect(Math.abs(b)).toBeLessThan(0.02));
  });

  test('while pinned, problem copy is visible and the pile sits in view', async ({ page, isMobile }) => {
    test.skip(isMobile, 'pin is desktop only');
    await page.goto('/');
    await page.waitForTimeout(800);
    const top = await page.locator('#problem').evaluate((el) => el.getBoundingClientRect().top + scrollY);
    await page.evaluate((y) => scrollTo(0, y + 10), top);
    await page.waitForTimeout(1200);
    expect(Number(await page.locator('#problem h2').evaluate((n) => getComputedStyle(n).opacity))).toBe(1);
    const centres = await page.locator('[data-pile-item]').evaluateAll((els) =>
      els.map((el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
    for (const [x, y] of centres) {
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(1440);
      expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(900);
    }
  });

  test('reveals below a pinned section fire on arrival, not a pin-length late', async ({ page, isMobile }) => {
    test.skip(isMobile, 'pin is desktop only');
    await page.goto('/');
    await page.waitForTimeout(800);
    const target = page.locator('footer .wordmark');
    const top = await target.evaluate((el) => el.getBoundingClientRect().top + scrollY);
    await page.evaluate((y) => scrollTo(0, y - innerHeight * 0.6), top);
    await page.waitForTimeout(1500);
    expect(Number(await target.evaluate((n) => getComputedStyle(n).opacity))).toBeGreaterThan(0.9);
  });
});

test.describe('photo drift', () => {
  const rowX = (page: import('@playwright/test').Page) =>
    page.locator('[data-drift-row]').first().evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);

  test('rows move on their own', async ({ page }) => {
    await page.goto('/');
    await page.locator('#bento').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const a = await rowX(page);
    await page.waitForTimeout(1000);
    expect(Math.abs((await rowX(page)) - a)).toBeGreaterThan(5);
  });

  test('stays still with reduced motion and scrolls by hand instead', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('#bento').scrollIntoViewIfNeeded();
    const a = await rowX(page);
    await page.waitForTimeout(1000);
    expect(await rowX(page)).toBe(a);
    const viewport = page.locator('[data-drift-viewport]').first();
    expect(await viewport.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });

  test('dragging a row does not open a link, a click does', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse drag');
    await page.goto('/');
    const tile = page.locator('#bento a[data-bento-tile]').first();
    await page.locator('#bento').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const box = (await page.locator('[data-drift-row]').first().boundingBox())!;
    const y = box.y + box.height / 2;
    const x = 700;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 220, y, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    expect(new URL(page.url()).pathname).toBe('/');
    await page.mouse.click(x, y);
    await expect(page).toHaveURL(/\/products\//);
    expect(tile).toBeTruthy();
  });

  test('a vertical swipe over the drift scrolls the page', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await page.goto('/');
    await page.locator('#bento').scrollIntoViewIfNeeded();
    const box = (await page.locator('[data-drift-row]').first().boundingBox())!;
    const before = await page.evaluate(() => scrollY);
    const cdp = await page.context().newCDPSession(page);
    const x = 200, y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 30 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
  });

  test('does not double up after navigating away and back', async ({ page }) => {
    await page.goto('/');
    await page.locator('#products a[data-product]').first().click();
    await expect(page).toHaveURL(/\/products\//);
    await page.goBack();
    await page.locator('#bento').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.querySelectorAll('[data-drift-running]').length)).toBe(2);
    expect(await page.evaluate(() => (window as Window & { __driftTickers?: number }).__driftTickers)).toBe(2);
  });
});

test('the drift never makes the home page wider than the screen', async ({ page }) => {
  await page.goto('/');
  await page.locator('#bento').scrollIntoViewIfNeeded();
  // a row that stretches its grid pushes the header (and its menu button) off the side of a phone
  for (const vp of await page.locator('[data-drift-viewport]').all()) {
    expect((await vp.boundingBox())!.width).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  }
});

test('a drift photo with keyboard focus is on screen and holds still', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await page.goto('/');
  await page.locator('#bento').scrollIntoViewIfNeeded();
  await page.waitForTimeout(3000); // let the rows drift away from their start
  const tiles = page.locator('#bento [data-drift-row]').first().locator('a[data-bento-tile]:not([data-copy])');
  const count = await tiles.count();
  for (const i of [count - 1, 1]) {
    await tiles.nth(i).focus();
    await page.waitForTimeout(700); // a focused photo straightens out of its tilt first
    const a = (await tiles.nth(i).boundingBox())!;
    const vw = await page.evaluate(() => innerWidth);
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.x + a.width).toBeLessThanOrEqual(vw);
    await page.waitForTimeout(700);
    expect(Math.abs((await tiles.nth(i).boundingBox())!.x - a.x)).toBeLessThan(2);
  }
});
