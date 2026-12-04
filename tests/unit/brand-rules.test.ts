import { readFileSync } from 'node:fs';
import { globSync } from 'tinyglobby';
import { describe, expect, it } from 'vitest';

const files = globSync(['src/**/*.{astro,css,ts}'], { ignore: ['src/styles/tokens.css'] });
const copy = globSync(['src/content/**/*.md', 'src/**/*.astro']);
const read = (f: string) => readFileSync(f, 'utf8');

// the 2026-11-30 identity: colours, shadows and fonts come from tokens.css; copy rules are unchanged
describe('brand rules', () => {
  it('finds source files to check', () => expect(files.length).toBeGreaterThan(0));

  it.each(files)('%s has no colour literals outside tokens.css', (f) => {
    expect(read(f)).not.toMatch(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\brgba?\(/);
  });
  it.each(files)('%s takes its shadows from the paper-shadow tokens', (f) => {
    expect(read(f)).not.toMatch(/(box|text)-shadow\s*:(?!\s*(?:none|var\(--paper-shadow))/);
  });
  it.each(files)('%s uses only the identity fonts', (f) => {
    expect(read(f)).not.toMatch(/font-family\s*:(?!\s*(?:var\(--font-|inherit))/);
  });
  it.each(copy)('%s has no emoji', (f) => {
    expect(read(f)).not.toMatch(/(?![©®™])\p{Extended_Pictographic}/u);
  });
  it.each(globSync(['src/content/**/*.md']))('%s copy has no exclamation marks', (f) => {
    expect(read(f).replace(/^---[\s\S]*?---/, '')).not.toContain('!');
  });
  // a campaign's copy lives in its frontmatter, so check all of it
  it.each(globSync(['src/content/campaigns/**/*.md']))('%s campaign copy has no exclamation marks', (f) => {
    expect(read(f)).not.toContain('!');
  });
  // only the Grid Shelf may mention customisation, and only from its own content file
  it.each(copy.filter((f) => !f.includes('content/products/grid-shelf/')))('%s does not advertise custom orders', (f) => {
    expect(read(f)).not.toMatch(/made to order|custom|bespoke|any size|your size|what you will put on it|size, wood/i);
  });
  // the studio makes wood and metal pieces, some by hand and some by machine or laser:
  // studio-wide copy stays material- and process-neutral; "handmade" belongs on a product's own page
  it.each(globSync(['src/components/**/*.astro', 'src/layouts/**/*.astro', 'src/pages/**/*.astro', 'src/config/**/*.ts']))(
    '%s makes no studio-wide handmade or wood-only claims', (f) => {
      expect(read(f)).not.toMatch(/handmade|(made|finished|cut|joined) by hand|one at a time|wooden|nothing comes off a production line/i);
    });
  it.each(copy)('%s does not mention Shill Karai', (f) => {
    expect(read(f)).not.toMatch(/shill\s*karai/i);
  });
});
