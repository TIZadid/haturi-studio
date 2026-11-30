import { expect, test } from '@playwright/test';

test('home renders with brand title and self-hosted fonts', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await expect(page).toHaveTitle(/Haturi Studio/);
  const family = await page.locator('h1').evaluate((el) => getComputedStyle(el).fontFamily);
  expect(family).toContain('Bagel Fat One');
  await page.evaluate(() => document.fonts.ready);
  // the display face is self-hosted: loading it must find a real font file
  expect(await page.evaluate(async () => (await document.fonts.load('40px "Bagel Fat One"', 'Haturi')).length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.fonts.check('700 20px "Bricolage Grotesque Variable"'))).toBe(true);
  expect(errors).toEqual([]);
});
