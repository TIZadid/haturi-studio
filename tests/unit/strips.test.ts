import { describe, expect, it } from 'vitest';
import { nextStrip, stripTilt } from '../../src/lib/strips';

describe('nextStrip', () => {
  it('wraps right past the last strip', () => expect(nextStrip(4, 3, 'ArrowRight')).toBe(0));
  it('wraps left past the first strip', () => expect(nextStrip(4, 0, 'ArrowLeft')).toBe(3));
  it('Home goes to the first', () => expect(nextStrip(4, 2, 'Home')).toBe(0));
  it('End goes to the last', () => expect(nextStrip(4, 1, 'End')).toBe(3));
  it('a single strip stays put', () => expect(nextStrip(1, 0, 'ArrowRight')).toBe(0));
});

describe('stripTilt', () => {
  it('strips before the open one turn towards it', () => expect(stripTilt(0, 2)).toBe(24));
  it('strips after the open one turn the other way', () => expect(stripTilt(3, 2)).toBe(-24));
  it('the open strip faces forward', () => expect(stripTilt(2, 2)).toBe(0));
});
