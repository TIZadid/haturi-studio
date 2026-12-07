import { expect, test, type Page } from '@playwright/test';

const ENDPOINT = 'https://orders.test/exec';

async function useEndpoint(page: Page) {
  await page.locator('[data-order-form]').evaluate((f: HTMLFormElement, url) => {
    f.dataset.pricing = JSON.stringify({ ...JSON.parse(f.dataset.pricing!), endpoint: url });
  }, ENDPOINT);
}

async function fill(page: Page) {
  await page.getByLabel('Full name').fill('Rafi Ahmed');
  await page.getByLabel('Phone number').fill('+880 1712 345678');
  await page.getByRole('radio', { name: /Outside Dhaka/ }).check();
  await page.getByLabel('District').selectOption('Sylhet');
  await page.getByLabel('Full address').fill('House 4, Road 2, Zindabazar');
  await page.getByRole('button', { name: 'One more' }).click();
}

test('/finisher: a full order reaches the sheet endpoint and shows the order ID', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let body: Record<string, unknown> | null = null;
  let calls = 0;
  await page.route(ENDPOINT, async (route) => {
    calls++;
    body = JSON.parse(route.request().postData()!);
    await new Promise((r) => setTimeout(r, 400));
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, orderId: 'HS-FIN-0001', total: 3150 }) });
  });
  await page.goto('/finisher');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your medal needs a home.');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.getByText('Code ASHTOBORNO2026 applied')).toBeVisible();
  await expect(page.getByText('Valid till 15 January 2027')).toBeVisible();
  // while ordering: a quiet follow line under the form, opening in a new tab so the form is kept
  const line = page.locator('[data-follow="line"]');
  await expect(line).toBeVisible();
  await expect(line.locator('[data-follow-link="instagram"]')).toHaveAttribute('href', 'https://www.instagram.com/haturistudio/');
  await expect(line.locator('[data-follow-link="facebook"]')).toHaveAttribute('href', 'https://www.facebook.com/haturistudio');
  for (const a of await line.locator('a').all()) await expect(a).toHaveAttribute('target', '_blank');
  await useEndpoint(page);
  await fill(page);
  await expect(page.locator('[data-sum-total]')).toHaveText('৳3,150');
  // the summary shows the regular price, what the code takes off, and the saving
  await expect(page.locator('[data-sum-regular]')).toHaveText('৳3,300');
  await expect(page.locator('[data-sum-saved]')).toHaveText('−৳300');
  await expect(page.locator('[data-sum-save]')).toHaveText('৳300');
  await page.waitForTimeout(2600);
  const submit = page.locator('[data-submit]');
  await submit.click();
  await expect(submit).toBeDisabled();
  await submit.click({ force: true }).catch(() => {});
  await expect(page.locator('[data-order-id]')).toHaveText('HS-FIN-0001');
  await expect(page.locator('[data-order-form]')).toBeHidden();
  await expect(page.getByText("We'll call you within 24 hours")).toBeVisible();
  // after the order: following the pages is the main next step
  const card = page.locator('[data-thanks] [data-follow="card"]');
  await expect(card).toBeVisible();
  await expect(card.locator('[data-follow-link="instagram"]')).toBeVisible();
  await expect(card.locator('[data-follow-link="facebook"]')).toBeVisible();
  expect(calls).toBe(1);
  expect(body).toMatchObject({ campaign: 'finisher', phone: '01712345678', area: 'outside', district: 'Sylhet', quantity: 2, coupon: 'ASHTOBORNO2026', website: '' });
  expect(errors).toEqual([]);
});

test('/finisher: a failed order keeps the details and offers DMs, and a retry reuses the same request', async ({ page }) => {
  const ids: string[] = [];
  let fail = true;
  await page.route(ENDPOINT, async (route) => {
    ids.push(JSON.parse(route.request().postData()!).requestId);
    if (fail) return route.abort('internetdisconnected');
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, orderId: 'HS-FIN-0002' }) });
  });
  await page.goto('/finisher');
  await useEndpoint(page);
  await fill(page);
  await page.waitForTimeout(2600);
  await page.locator('[data-submit]').click();
  const failed = page.locator('[data-failed]');
  await expect(failed).toBeVisible();
  await expect(failed.getByRole('link', { name: /Instagram/ })).toBeVisible();
  await expect(page.getByLabel('Full name')).toHaveValue('Rafi Ahmed');
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('[data-order-id]')).toHaveText('HS-FIN-0002');
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});

test('/finisher: invalid fields are flagged and nothing is sent', async ({ page }) => {
  let calls = 0;
  await page.route(ENDPOINT, (route) => { calls++; return route.abort(); });
  await page.goto('/finisher');
  await useEndpoint(page);
  await page.getByLabel('Phone number').fill('12345');
  // on a phone the floating "Order now" bar slides away once the form is in view
  await page.locator('[data-submit]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-sticky]')).toHaveClass(/is-away/);
  await page.locator('[data-submit]').click();
  await expect(page.getByText('Please write your name.')).toBeVisible();
  await expect(page.getByText("doesn't look like a Bangladeshi mobile")).toBeVisible();
  await expect(page.getByText('Choose where we deliver.')).toBeVisible();
  await expect(page.getByLabel('District')).toBeHidden();
  expect(calls).toBe(0);
});

test('/finisher: after 15 January 2027 the offer closes itself', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-16T00:00:01+06:00') });
  await page.goto('/finisher');
  await expect(page.getByText('This finisher offer has ended')).toBeVisible();
  await expect(page.locator('[data-order-form]')).toBeHidden();
  await expect(page.locator('.price')).toBeHidden();
  await expect(page.locator('.ended').getByRole('link', { name: /Messenger/ })).toBeVisible();
});

test('/finisher: still open on the last evening in Dhaka', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-15T23:59:00+06:00') });
  await page.goto('/finisher');
  await expect(page.locator('[data-order-form]')).toBeVisible();
  await expect(page.getByText('This finisher offer has ended')).toBeHidden();
});

test('/finisher: phone layout has no sideways scroll', async ({ page }) => {
  await page.goto('/finisher');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('/finisher: the chosen delivery area reads as selected, and the whole coupon code shows', async ({ page }) => {
  await page.goto('/finisher');
  const inside = page.locator('.area').first();
  await inside.click();
  const soot = await page.evaluate(() => { const d = document.createElement('div'); d.style.color = 'var(--soot)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
  // the card fades to its selected colour
  await expect.poll(() => inside.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(soot);
  const coupon = page.locator('#f-coupon');
  expect(await coupon.evaluate((e: HTMLInputElement) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test('/finisher: outside Dhaka asks for the district from a full dropdown, not free text', async ({ page }) => {
  await page.goto('/finisher');
  const district = page.getByLabel('District');
  await expect(district).toBeHidden();
  await page.getByRole('radio', { name: /Outside Dhaka/ }).check();
  await expect(district).toBeVisible();
  expect(await district.evaluate((e) => e.tagName)).toBe('SELECT');
  const options = await district.locator('option').allTextContents();
  expect(options[0]).toBe('Choose your district');
  expect(options).toHaveLength(64); // the prompt plus the 63 districts outside Dhaka
  expect(options).toContain('Sylhet');
  expect(options).toContain('Cox\'s Bazar');
  expect(options).not.toContain('Dhaka');
});

test('/finisher: on desktop, arrows step through the photos', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones swipe');
  await page.goto('/finisher');
  const track = page.locator('[data-track]');
  const prev = page.locator('[data-gallery-prev]'), next = page.locator('[data-gallery-next]');
  await expect(next).toBeVisible();
  await expect(prev).toBeDisabled();
  await next.click();
  await expect.poll(() => track.evaluate((t) => t.scrollLeft)).toBeGreaterThan(100);
  await expect(prev).toBeEnabled();
  await prev.click();
  await expect.poll(() => track.evaluate((t) => t.scrollLeft)).toBeLessThan(5);
});

test('/finisher: the sun sits inside the intro card on desktop', async ({ page, isMobile }) => {
  test.skip(isMobile, 'on phones it peeks over the corner on purpose');
  await page.goto('/finisher');
  const card = (await page.locator('.intro').boundingBox())!, sun = (await page.locator('.intro__sun').boundingBox())!;
  expect(sun.y).toBeGreaterThanOrEqual(card.y);
  expect(sun.x + sun.width).toBeLessThanOrEqual(card.x + card.width);
});
