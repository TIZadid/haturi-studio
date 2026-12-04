import { expect, test } from '@playwright/test';

test.describe('site chrome', () => {
  test('header DM links open Instagram and Messenger in a new tab', async ({ page }) => {
    await page.goto('/');
    const ig = page.locator('header a[data-dm="instagram"]');
    await expect(ig).toHaveAttribute('href', /^https:\/\/ig\.me\/m\/[a-z0-9._]+$/);
    await expect(page.locator('header a[data-dm="messenger"]')).toHaveAttribute('href', /^https:\/\/m\.me\/[a-z0-9.]+$/);
    for (const a of await page.locator('header a[data-dm]').all()) {
      await expect(a).toHaveAttribute('target', '_blank');
      await expect(a).toHaveAttribute('rel', /noopener/);
    }
  });

  test('footer shows wordmark and instagram handle', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('footer .wordmark')).toHaveText('Haturi Studio.');
    await expect(page.locator('footer a[href*="instagram.com"]')).toBeVisible();
  });

  test('no horizontal page scroll and no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/');
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('reduced motion leaves revealed content fully visible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (const el of await page.locator('[data-reveal]').all()) {
      await el.scrollIntoViewIfNeeded();
      expect(Number(await el.evaluate((n) => getComputedStyle(n).opacity))).toBe(1);
    }
  });
});

test.describe('phone pages', () => {
  for (const path of ['/', '/products/medal-hanger', '/finisher']) {
    test(`${path} cannot be dragged sideways`, async ({ page, isMobile }) => {
      test.skip(!isMobile, 'touch only');
      await page.goto(path);
      await page.evaluate(() => scrollTo(0, 600));
      const cdp = await page.context().newCDPSession(page);
      const y = 400;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y }] });
      for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - i * 25, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => [scrollX, visualViewport!.offsetLeft, visualViewport!.pageLeft])).toEqual([0, 0, 0]);
      // nothing outside a clipping box reaches past the right edge (the closed menu used to)
      const wide = await page.evaluate(() => {
        const W = document.documentElement.clientWidth;
        return [...document.querySelectorAll('header *')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.right > W + 1; }).length;
      });
      expect(wide).toBe(0);
    });
  }
});
