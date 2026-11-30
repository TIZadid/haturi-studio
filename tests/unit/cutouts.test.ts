import { describe, expect, it } from 'vitest';
import { CUTOUTS, cutout, type CutoutName } from '../../src/lib/cutouts';

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('cut-out shapes', () => {
  it('offers several distinct shapes', () => {
    expect(CUTOUTS.length).toBeGreaterThanOrEqual(7);
    expect(new Set(CUTOUTS.map((n) => cutout(n))).size).toBe(CUTOUTS.length);
  });
  it.each(CUTOUTS)('%s is a closed path that stays inside its 100 x 100 tile', (name: CutoutName) => {
    const d = cutout(name);
    expect(d).toMatch(/^M/);
    expect(d.trim()).toMatch(/Z$/);
    for (const n of numbers(d)) { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(100); }
  });
  it('is deterministic, so the server and the browser draw the same shape', () => {
    expect(cutout('blossom')).toBe(cutout('blossom'));
  });
});
