import { expect, test } from '@playwright/test';

for (const [id, word, other] of [['medal-hanger', 'Medal Hanger.', 'grid-shelf'], ['grid-shelf', 'Grid Shelf.', 'medal-hanger']]) {
  test.describe(id, () => {
    test('renders hero, specs, gallery, reel and next link', async ({ page }) => {
      await page.goto(`/products/${id}`);
      await expect(page.locator('h1')).toHaveText(word);
      await expect(page.locator('[data-viewer]')).toBeVisible();
      expect(await page.locator('.specs dt').count()).toBeGreaterThan(2);
      expect(await page.locator('[data-callout]').count()).toBeGreaterThan(0);
      expect(await page.locator('[data-gallery] [data-strip]').count()).toBeGreaterThan(0);
      await expect(page.locator('a[data-next]')).toHaveAttribute('href', `/products/${other}`);
      await expect(page.locator('main a[data-dm="instagram"]').first()).toBeVisible();
    });
  });
}

test('card click navigates with view transition and back returns home', async ({ page }) => {
  await page.goto('/');
  await page.locator('#products a[data-product]').first().click();
  await expect(page).toHaveURL(/\/products\//);
  await expect(page.locator('h1')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#products')).toBeAttached();
});

test('unknown product is a 404 with a way home', async ({ page }) => {
  const res = await page.goto('/products/chair');
  expect(res?.status()).toBe(404);
  await expect(page.locator('main a[href="/"]')).toBeVisible();
});

test('first screen shows the wordmark and the product photo', async ({ page, isMobile }) => {
  await page.goto('/products/medal-hanger');
  const vh = page.viewportSize()!.height;
  const h1 = (await page.locator('h1').boundingBox())!;
  expect(h1.y + h1.height).toBeLessThan(vh);
  const viewer = (await page.locator('[data-viewer]').boundingBox())!;
  const img = (await page.locator('[data-viewer] img').boundingBox())!;
  expect(Math.abs(img.y - viewer.y)).toBeLessThan(2);
  if (!isMobile) {
    expect(img.y).toBeLessThan(vh * 0.4);
    const dm = (await page.locator('main a[data-dm="instagram"]').first().boundingBox())!;
    expect(dm.y + dm.height).toBeLessThan(vh);
  }
});

test('medal hanger page draws its sketch, labelled Teak / Shegun', async ({ page }) => {
  await page.goto('/products/medal-hanger');
  const sketch = page.locator('[data-sketch]');
  await expect(sketch).toHaveCount(1);
  await expect(sketch.locator('[data-sketch-label]')).toContainText(['Teak / Shegun']);
  await sketch.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 1600);
  await page.waitForTimeout(1500);
  const clip = await sketch.locator('[data-sketch-draw]').evaluate((el) => getComputedStyle(el).clipPath);
  expect(['none', 'inset(0px)', 'inset(0px 0% 0px 0px)', 'inset(0px 0px 0px 0px)']).toContain(clip);
});

test('products without a sketch show no sketch section', async ({ page }) => {
  await page.goto('/products/grid-shelf');
  await expect(page.locator('[data-sketch]')).toHaveCount(0);
});

test('the whole sketch and its labels fit on screen while pinned', async ({ page, isMobile }) => {
  test.skip(isMobile, 'pin is desktop only');
  await page.setViewportSize({ width: 1440, height: 760 }); // a common laptop height
  await page.goto('/products/medal-hanger');
  const top = await page.locator('[data-sketch]').evaluate((el) => el.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => scrollTo(0, y + 600), top);
  await page.waitForTimeout(1200);
  const vh = page.viewportSize()!.height;
  for (const pill of await page.locator('[data-sketch-label]').all()) {
    const b = (await pill.boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(vh);
  }
});

test.describe('in-place gallery', () => {
  const strips = (page: import('@playwright/test').Page) => page.locator('#gallery [data-strip]');

  test('opens a strip on hover and shows its caption', async ({ page, isMobile }) => {
    test.skip(isMobile, 'hover is desktop only');
    await page.goto('/products/medal-hanger');
    const s = strips(page);
    const n = await s.count();
    await s.nth(2).scrollIntoViewIfNeeded();
    await expect(s.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await s.nth(2).hover();
    await expect(s.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await expect(s.nth(0)).toHaveAttribute('aria-pressed', 'false');
    await expect(s.nth(2).locator('[data-strip-caption]')).toBeVisible();
    await expect(s.nth(2).locator('[data-strip-caption]')).toContainText(`03 / ${String(n).padStart(2, '0')}`);
    // the open strip ends up much wider than a closed one
    await page.waitForTimeout(900);
    const open = (await s.nth(2).boundingBox())!, closed = (await s.nth(0).boundingBox())!;
    expect(open.width).toBeGreaterThan(closed.width * 3);
  });

  test('owners photos follow the piece in their own gallery', async ({ page }) => {
    await page.goto('/products/medal-hanger');
    const owners = page.locator('#owners');
    await expect(owners.locator('.tag')).toHaveText('On their walls');
    const order = await page.evaluate(() => {
      const g = document.querySelector('#gallery')!, o = document.querySelector('#owners')!;
      return !!(g.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(order).toBe(true);
    const os = owners.locator('[data-strip]');
    expect(await os.count()).toBeGreaterThan(1);
    await os.nth(1).scrollIntoViewIfNeeded();
    await os.nth(1).click();
    await expect(os.nth(1)).toHaveAttribute('aria-pressed', 'true');
    // opening an owner photo leaves the product gallery as it was
    await expect(strips(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
  });

  test('is keyboard operable', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard is desktop only');
    await page.goto('/products/medal-hanger');
    const s = strips(page);
    await s.nth(0).focus();
    await page.keyboard.press('ArrowRight');
    await expect(s.nth(1)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(s.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(s.nth(0)).toHaveAttribute('aria-pressed', 'true');
  });

  test('strips stack on phones and open on tap', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout');
    await page.goto('/products/medal-hanger');
    const s = strips(page);
    await s.nth(1).scrollIntoViewIfNeeded();
    const b1 = (await s.nth(1).boundingBox())!, b2 = (await s.nth(2).boundingBox())!;
    expect(b2.y).toBeGreaterThan(b1.y + b1.height - 1);
    await s.nth(1).tap();
    await expect(s.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(900);
    expect((await s.nth(1).boundingBox())!.height).toBeGreaterThan((await s.nth(2).boundingBox())!.height * 2);
    // the open photo stays inside the page margin
    expect((await s.nth(1).boundingBox())!.x).toBeGreaterThanOrEqual(15);
  });

  test('a vertical swipe over the gallery scrolls the page', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await page.goto('/products/medal-hanger');
    const s = strips(page);
    await s.nth(0).scrollIntoViewIfNeeded();
    const box = (await s.nth(0).boundingBox())!;
    const before = await page.evaluate(() => scrollY);
    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2, y = box.y + Math.min(box.height * 0.6, 300);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 30 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
  });
});
