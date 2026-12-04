import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';

beforeAll(() => execSync('npx astro build', { stdio: 'ignore' }));

// URLs printed as QR codes. Each must keep building for good, even long after its offer ends:
// never remove a line here, and never rename or delete its folder in src/content/campaigns.
const PRINTED = ['finisher'];

it.each(PRINTED)('printed QR page /%s still builds', (slug) => {
  expect(existsSync(`dist/${slug}/index.html`)).toBe(true);
});

it.each(PRINTED)('/%s stays out of search and the sitemap', (slug) => {
  const html = readFileSync(`dist/${slug}/index.html`, 'utf8');
  expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  expect(readFileSync('dist/sitemap-0.xml', 'utf8')).not.toContain(`/${slug}<`);
});

it('nothing on the site links to a campaign page', () => {
  for (const page of ['dist/index.html', 'dist/products/medal-hanger/index.html']) {
    const html = readFileSync(page, 'utf8');
    for (const slug of PRINTED) expect(html, page).not.toMatch(new RegExp(`href="/${slug}["#?]`));
  }
});

it('campaigns.json carries server-side prices for every printed page', () => {
  const json = JSON.parse(readFileSync('dist/campaigns.json', 'utf8'));
  for (const slug of PRINTED) {
    expect(json[slug]).toMatchObject({ slug, orderPrefix: expect.stringMatching(/^HS-/), code: expect.any(String) });
    expect(Date.parse(json[slug].endsAt)).not.toBeNaN();
  }
  expect(json.finisher).toMatchObject({ code: 'ASHTOBORNO2026', offerPrice: 1500, regularPrice: 1650, delivery: { inside: 100, outside: 150 }, endsAt: '2027-01-15T18:00:00.000Z' });
});

it('the campaign page ships no motion libraries', () => {
  const html = readFileSync('dist/finisher/index.html', 'utf8');
  const scripts = [...html.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => readFileSync(`dist${m[1]}`, 'utf8'));
  for (const s of scripts) {
    expect(s).not.toContain('WebGLRenderer');
    expect(s).not.toContain('ScrollTrigger');
  }
});
