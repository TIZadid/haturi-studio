import { describe, expect, it } from 'vitest';
import { groupFamilies, type Family } from '../../src/lib/families';

const fams: Family[] = [
  { id: 'medal-hanger', name: 'Medal Hanger', audience: 'For runners', line: 'a' },
  { id: 'grid-shelf', name: 'Grid Shelf', audience: 'For collectors', line: 'b' },
  { id: 'lamp', name: 'Lamp', audience: 'For evenings', line: 'c' },
];
const p = (id: string, order: number, family?: string) => ({ id, data: { order, name: id, family, audience: 'For you', tagline: 'One line.' } });

describe('product families', () => {
  it('puts each product under its family, in family order, keeping empty families as in the workshop', () => {
    const g = groupFamilies(fams, [p('grid-shelf', 2), p('mh-two-rail', 1, 'medal-hanger')]);
    expect(g.map((f) => f.id)).toEqual(['medal-hanger', 'grid-shelf', 'lamp']);
    expect(g[0].variants.map((v) => v.id)).toEqual(['mh-two-rail']);
    expect(g[1].variants.map((v) => v.id)).toEqual(['grid-shelf']); // no family field: falls back to its own id
    expect(g[2].variants).toEqual([]);
    expect(g.map((f) => f.inWorkshop)).toEqual([false, false, true]);
  });
  it('sorts variants by their order', () => {
    const g = groupFamilies(fams, [p('b', 3, 'medal-hanger'), p('a', 1, 'medal-hanger')]);
    expect(g[0].variants.map((v) => v.id)).toEqual(['a', 'b']);
  });
  it('gives a product with no family its own row after the listed ones, so a new folder always shows', () => {
    const g = groupFamilies(fams, [p('stool', 5)]);
    expect(g.at(-1)).toMatchObject({ id: 'stool', name: 'stool', audience: 'For you', line: 'One line.', inWorkshop: false });
  });
  it('refuses a product whose family is misspelled, so nothing silently disappears', () => {
    expect(() => groupFamilies(fams, [p('x', 1, 'nope')])).toThrow(/nope/);
  });
});
