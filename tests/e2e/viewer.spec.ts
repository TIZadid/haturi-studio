import { expect, test } from '@playwright/test';

test('medal hanger viewer mounts one canvas over the photo', async ({ page }) => {
  await page.goto('/products/medal-hanger');
  const viewer = page.locator('[data-viewer="medal-hanger"]');
  await expect(viewer).toHaveAttribute('data-ready', '', { timeout: 30_000 });
  await expect(viewer.locator('canvas')).toHaveCount(1);
});

test('vertical swipe over the viewer scrolls the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await page.goto('/products/medal-hanger');
  const viewer = page.locator('[data-viewer]');
  await expect(viewer).toHaveAttribute('data-ready', '', { timeout: 30_000 });
  const box = (await viewer.locator('canvas').boundingBox())!;
  const before = await page.evaluate(() => scrollY);
  const cdp = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2, y = box.y + box.height * 0.4;
  // raw touch events: Input.synthesizeScrollGesture does not scroll in headless shell at all
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 30 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
});

for (const [id, max] of [['medal-hanger', 16], ['grid-shelf', 16]] as const) {
  test(`${id}: taps add pieces up to ${max}, reset clears`, async ({ page }) => {
    await page.goto(`/products/${id}`);
    const viewer = page.locator(`[data-viewer="${id}"]`);
    await expect(viewer).toHaveAttribute('data-ready', '', { timeout: 30_000 });
    const canvas = viewer.locator('canvas');
    const box = (await canvas.boundingBox())!;
    // 35% down hits the hanger board (it sits high in frame) and the shelf's upper rows
    for (let i = 0; i < max + 2; i++) await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.35);
    await expect(viewer).toHaveAttribute('data-count', String(max));
    await expect(viewer.locator('[data-viewer-count]')).toContainText(`${max} / ${max}`);
    await viewer.locator('[data-viewer-reset]').click();
    await expect(viewer).toHaveAttribute('data-count', '0');
  });
}

for (const [id, start] of [['medal-hanger', 3], ['grid-shelf', 4]] as const) {
  test(`${id}: starts with ${start} pieces so it reads as the product in use`, async ({ page }) => {
    await page.goto(`/products/${id}`);
    const viewer = page.locator(`[data-viewer="${id}"]`);
    await expect(viewer).toHaveAttribute('data-ready', '', { timeout: 30_000 });
    await expect(viewer).toHaveAttribute('data-count', String(start));
  });
}

test('viewer stops drawing when idle and nothing moves', async ({ page }) => {
  // reduced motion turns off the idle sway, so after the settle window nothing should be drawn
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/products/medal-hanger?debug3d');
  const viewer = page.locator('[data-viewer="medal-hanger"]');
  await expect(viewer).toHaveAttribute('data-ready', '', { timeout: 30_000 });
  const frames = () => viewer.evaluate((el) => (el as HTMLElement & { __viewerDebug: { frames(): number } }).__viewerDebug.frames());
  await page.waitForTimeout(2500);
  const a = await frames();
  await page.waitForTimeout(1000);
  expect(await frames()).toBe(a);
  // and a drag wakes it up again
  const box = (await viewer.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await frames()).toBeGreaterThan(a);
});

test('the idle sway does not redraw the shadows', async ({ page }) => {
  await page.goto('/products/medal-hanger?debug3d');
  const viewer = page.locator('[data-viewer="medal-hanger"]');
  await expect(viewer).toHaveAttribute('data-ready', '', { timeout: 30_000 });
  const read = () => viewer.evaluate((el) => {
    const d = (el as HTMLElement & { __viewerDebug: { frames(): number; shadowPasses(): number } }).__viewerDebug;
    return { frames: d.frames(), shadows: d.shadowPasses() };
  });
  // the sway starts 3s after the last input; the starting medals have settled long before
  await page.waitForTimeout(4500);
  const a = await read();
  await page.waitForTimeout(1000);
  const b = await read();
  expect(b.frames).toBeGreaterThan(a.frames);
  expect(b.shadows).toBe(a.shadows);
});

test('a resized viewer draws again when scrolled back into view, even with reduced motion', async ({ page, isMobile }) => {
  test.skip(isMobile, 'viewport resize');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/products/medal-hanger?debug3d');
  const viewer = page.locator('[data-viewer="medal-hanger"]');
  await expect(viewer).toHaveAttribute('data-ready', '', { timeout: 30_000 });
  const frames = () => viewer.evaluate((el) => (el as HTMLElement & { __viewerDebug: { frames(): number } }).__viewerDebug.frames());
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  const before = await frames();
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.waitForTimeout(2500); // longer than the after-input window
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  expect(await frames()).toBeGreaterThan(before);
});
