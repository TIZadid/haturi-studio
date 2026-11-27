import { describe, expect, it } from 'vitest';
import { splitRows, stepDrift, wrapOffset, type DriftState } from '../../src/lib/drift';

const o = { base: 30, dir: 1 as const, hoverSlow: 0.25, friction: 4 };
const rest: DriftState = { x: 0, v: 0, boost: 0, hovered: false, dragging: false };

describe('wrapOffset', () => {
  it('wraps a long way left back into one loop', () => expect(wrapOffset(-1250, 1000)).toBe(-250));
  it('wraps a small move right to the far end', () => expect(wrapOffset(30, 1000)).toBe(-970));
  it('leaves zero alone', () => expect(wrapOffset(0, 1000)).toBe(0));
  it('never returns -loopWidth itself', () => expect(wrapOffset(-1000, 1000)).toBe(0));
});

describe('stepDrift', () => {
  it('moves at the base speed in its direction', () => expect(stepDrift(rest, 1, o).x).toBeCloseTo(30));
  it('runs the other way for dir -1', () => expect(stepDrift(rest, 1, { ...o, dir: -1 }).x).toBeCloseTo(-30));
  it('slows down while hovered', () => expect(stepDrift({ ...rest, hovered: true }, 1, o).x).toBeCloseTo(7.5));
  it('ignores the base speed while dragging', () => expect(stepDrift({ ...rest, dragging: true, x: 5 }, 0.5, o).x).toBe(5));
  it('holds still while paused (a tile has keyboard focus)', () => expect(stepDrift({ ...rest, paused: true, x: 12 }, 1, o).x).toBe(12));
  it('a fling carries on and slows down', () => {
    let s: DriftState = { ...rest, v: 400 };
    const speeds: number[] = [];
    for (let i = 0; i < 5; i++) { s = stepDrift(s, 0.1, o); speeds.push(Math.abs(s.v)); }
    for (let i = 1; i < speeds.length; i++) expect(speeds[i]).toBeLessThan(speeds[i - 1]);
    expect(s.x).toBeGreaterThan(5 * 0.1 * 30);
  });
  it('a scroll boost fades away', () => {
    let s: DriftState = { ...rest, boost: 200 };
    for (let i = 0; i < 20; i++) s = stepDrift(s, 0.1, o);
    expect(Math.abs(s.boost)).toBeLessThan(5);
  });
});

describe('splitRows', () => {
  // the tile list already alternates products, so dealing pairs keeps both products in each row
  it('deals items to two rows in pairs', () => expect(splitRows([1, 2, 3, 4, 5, 6, 7])).toEqual([[1, 2, 5, 6], [3, 4, 7]]));
});
