import { describe, expect, it } from 'vitest';
import { swayAngle } from '../../src/scripts/three/sway';

describe('idle sway', () => {
  it('starts from the rest angle whenever it begins', () => {
    expect(swayAngle(3.17, 3.17)).toBe(0);
    expect(swayAngle(12, 12)).toBe(0);
  });
  it('swings evenly to both sides of the rest angle', () => {
    const start = 2.9;
    const samples = Array.from({ length: 400 }, (_, i) => swayAngle(start + i * 0.05, start));
    expect(Math.max(...samples)).toBeCloseTo(0.22, 2);
    expect(Math.min(...samples)).toBeCloseTo(-0.22, 2);
  });
});
