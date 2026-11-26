import { describe, expect, it } from 'vitest';
import { DISC, RAIL, medalZ, railFrontZ } from '../../src/scripts/three/models/medal-hanger';

describe('medal hanger geometry', () => {
  it('the upper rail stands further out from the board than the lower one', () => {
    expect(RAIL.rails[0].standoff).toBeGreaterThan(RAIL.rails[1].standoff);
  });
  it('medals on the upper rail hang in front of the lower rail and its medals', () => {
    expect(medalZ(0)).toBeGreaterThan(railFrontZ(1));
    expect(medalZ(0)).toBeGreaterThan(medalZ(1));
  });
  it('neighbouring medals on a rail sit at different depths, so overlapping discs never flicker', () => {
    const depth = DISC.thickness + DISC.rimTube * 2;
    for (const rail of [0, 1]) for (let i = 0; i < 7; i++) {
      expect(Math.abs(medalZ(rail, i) - medalZ(rail, i + 1))).toBeGreaterThan(depth);
    }
  });
  it('even a back-row medal on the upper rail hangs in front of every lower-rail medal', () => {
    const upper = Math.min(medalZ(0, 0), medalZ(0, 1));
    const lower = Math.max(medalZ(1, 0), medalZ(1, 1));
    expect(upper - lower).toBeGreaterThan(DISC.thickness + DISC.rimTube * 2);
  });
});
