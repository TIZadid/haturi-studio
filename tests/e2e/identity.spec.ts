import { expect, test } from '@playwright/test';

// the 2026-11-30 identity: the playful parts of the home page
test.describe('home interactions', () => {
  test('tapping a wall tile cuts a new shape, and shuffle re-cuts them all', async ({ page }) => {
    await page.goto('/');
    const tile = page.locator('[data-wall] [data-tile]').first();
    await tile.scrollIntoViewIfNeeded();
    const before = await tile.locator('path').getAttribute('d');
    await tile.click();
    await expect.poll(() => tile.locator('path').getAttribute('d')).not.toBe(before);
    await expect(page.locator('[data-wall-count]')).toHaveText('1');
    await page.locator('[data-wall-shuffle]').click();
    await expect(page.locator('[data-wall-count]')).toHaveText('13');
  });

  test('the order dial turns with its arrows and numbers', async ({ page }) => {
    await page.goto('/');
    const dial = page.locator('[data-dial]');
    await dial.scrollIntoViewIfNeeded();
    await page.locator('[data-dial-go="0"]').click();
    await expect(dial.locator('[data-step][data-on] h3')).toHaveText('Send a DM.');
    await page.locator('[data-dial-next]').click();
    await expect(dial.locator('[data-step][data-on] h3')).toHaveText('We confirm.');
    await page.locator('[data-dial-go="2"]').click();
    await expect(dial.locator('[data-step][data-on] h3')).toHaveText('It arrives.');
    await expect(page.locator('[data-dial-go="2"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-dial-next]').click();
    await expect(dial.locator('[data-step][data-on] h3')).toHaveText('Send a DM.');
  });

  test('hovering a piece in the list shows its photo in the preview', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the preview is a desktop feature; phones show swatch cards');
    await page.goto('/');
    const rows = page.locator('#products [data-product]');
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
