import { expect, test } from '@playwright/test';

// the 2026-11-30 identity: the playful parts of the home page
test.describe('home interactions', () => {
  test('the list shows only real products, with no invented pieces or variation names', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#products [data-family="medal-hanger"]')).toHaveAttribute('href', '/products/medal-hanger');
    await expect(page.locator('#products .row--workshop')).toHaveCount(0);
    await expect(page.locator('#products')).not.toContainText(/helmet|lamp|variation|two-rail/i);
    // the cut-out pattern is decoration on the page, not a feature that looks like a product
    await expect(page.locator('[data-wall]')).toHaveCount(0);
    await expect(page.locator('[data-band]')).toHaveAttribute('aria-hidden', 'true');
  });

  test('the footer handle is spelled out, with no @ that reads as an a', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('footer .handle')).toHaveText('Instagram / haturistudio');
  });

  test('the hero title is in the same ink as the hammer mark', async ({ page }) => {
    await page.goto('/');
    expect(await page.locator('#top h1').evaluate((n) => getComputedStyle(n).color)).toBe('rgb(43, 29, 18)');
  });

  test('all three order steps are on the page at once, and tapping one turns the dial', async ({ page }) => {
    await page.goto('/');
    const dial = page.locator('[data-dial]');
    await dial.scrollIntoViewIfNeeded();
    const steps = dial.locator('[data-step]');
    await expect(steps).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(steps.nth(i).locator('h3')).toBeVisible();
    // no pager controls that make it look like three pages
    await expect(page.locator('[data-dial-next], [data-dial-prev], [data-dial-go]')).toHaveCount(0);
    await steps.nth(2).click();
    await expect(dial.locator('[data-step][data-on] h3')).toContainText('It arrives.');
    await expect(dial).toHaveAttribute('data-active', '2');
  });

  test('the two DM buttons sit side by side on every screen', async ({ page }) => {
    await page.goto('/');
    for (const sel of ['#top', '#order']) {
      const pair = page.locator(`${sel} .dm__pair`).first();
      await pair.scrollIntoViewIfNeeded();
      const a = (await pair.locator('.dm__btn').nth(0).boundingBox())!, b = (await pair.locator('.dm__btn').nth(1).boundingBox())!;
      expect(Math.abs(a.y - b.y)).toBeLessThan(2);
      expect(b.x).toBeGreaterThan(a.x + a.width - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
  });

  test('hovering a piece in the list shows its photo in the preview', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the preview is a desktop feature; phones show swatch cards');
    await page.goto('/');
    const rows = page.locator('#products [data-family]');
    await rows.nth(1).scrollIntoViewIfNeeded();
    await rows.nth(1).hover();
    await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('[data-preview-card="1"]')).toHaveAttribute('data-on', '');
    await expect(page.locator('[data-preview-card="0"]')).not.toHaveAttribute('data-on', '');
  });

  test('a paper cut-out in the hero can be picked up and moved', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse drag');
    await page.goto('/');
    await page.waitForTimeout(2200); // after the intro
    const scrap = page.locator('[data-scrap]').first();
    const a = (await scrap.boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 160, a.y + a.height / 2 + 90, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    const b = (await scrap.boundingBox())!;
    expect(b.x - a.x).toBeGreaterThan(100);
  });

  test('photos never sit under a grain overlay', async ({ page }) => {
    await page.goto('/');
    // the paper grain lives behind each section's content, not in a layer over the page
    expect(await page.locator('svg.grain').count()).toBe(0);
    const img = page.locator('#products img').filter({ visible: true }).first();
    await img.scrollIntoViewIfNeeded();
    const box = (await img.boundingBox())!;
    const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('picture, a')?.tagName, [box.x + box.width / 2, box.y + box.height / 2]);
    expect(top).toBeTruthy();
  });
});

test.describe('on the bench', () => {
  test('tools are laid out around the mark, and a hovered tool says what it is', async ({ page, isMobile }) => {
    await page.goto('/');
    const board = page.locator('[data-board]');
    await board.scrollIntoViewIfNeeded();
    await expect(page.locator('#bench h2')).toHaveText('Haturi');
    await expect(board.locator('[data-tool]')).toHaveCount(11);
    // every tool stays on the board (no sideways scroll on phones)
    const b = (await board.boundingBox())!;
    for (const t of await board.locator('[data-tool] svg').all()) {
      const r = (await t.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(b.x - 2);
      expect(r.x + r.width).toBeLessThanOrEqual(b.x + b.width + 2);
    }
    if (isMobile) return;
    await board.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1500);
    const hammer = board.locator('[data-tool="8"]');
    await hammer.hover();
    await expect(hammer.locator('.tool__name')).toHaveCSS('opacity', '1');
    await expect(hammer.locator('.tool__name')).toHaveText('Claw hammer');
  });
});
