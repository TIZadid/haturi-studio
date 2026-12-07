import { describe, expect, it } from 'vitest';
import { clampQty, longDate, normalizePhone, offerEndsAt, quote, taka } from '../../src/lib/order';

describe('normalizePhone', () => {
  it.each([
    ['01712345678', '01712345678'],
    ['+8801712345678', '01712345678'],
    ['8801712345678', '01712345678'],
    ['008801712345678', '01712345678'],
    ['+880 1712-345678', '01712345678'],
    ['1712345678', '01712345678'],
    ['০১৭১২৩৪৫৬৭৮', '01712345678'],
    [' 019 1234 5678 ', '01912345678'],
  ])('%s → %s', (input, out) => expect(normalizePhone(input)).toBe(out));

  it.each(['', '0171234567', '017123456789', '01212345678', '02712345678', '+911712345678', 'abc', '0171234567a'])(
    'rejects %s', (input) => expect(normalizePhone(input)).toBeNull());
});

describe('quote', () => {
  const p = { offerPrice: 1500, regularPrice: 1650, delivery: { inside: 100, outside: 150 }, maxQty: 5 };
  it('one inside Dhaka', () => expect(quote(p, 1, 'inside')).toEqual({ qty: 1, regular: 1650, saved: 150, items: 1500, delivery: 100, total: 1600 }));
  it('three outside Dhaka', () => expect(quote(p, 3, 'outside')).toEqual({ qty: 3, regular: 4950, saved: 450, items: 4500, delivery: 150, total: 4650 }));
  it('no regular price means nothing saved', () => expect(quote({ ...p, regularPrice: undefined }, 2, 'inside')).toMatchObject({ regular: 3000, saved: 0 }));
  it('no area yet means no delivery', () => expect(quote(p, 2, '').total).toBe(3000));
  it('clamps quantity to 1–max', () => {
    expect(clampQty(0, 5)).toBe(1);
    expect(clampQty(9, 5)).toBe(5);
    expect(clampQty(Number.NaN, 5)).toBe(1);
    expect(quote(p, 12, 'inside').qty).toBe(5);
  });
});

describe('dates and money', () => {
  it('formats taka with Bangladeshi grouping', () => {
    expect(taka(1500)).toBe('৳1,500');
    expect(taka(150000)).toBe('৳1,50,000');
  });
  it('an offer valid till 15 January ends at midnight Dhaka time', () => {
    const end = offerEndsAt('2027-01-15');
    expect(end.toISOString()).toBe('2027-01-15T18:00:00.000Z');
    expect(new Date('2027-01-15T23:59:59+06:00') < end).toBe(true);
    expect(new Date('2027-01-16T00:00:00+06:00') >= end).toBe(true);
  });
  it('rolls over month ends', () => expect(offerEndsAt('2027-01-31').toISOString()).toBe('2027-01-31T18:00:00.000Z'));
  it('rejects loose dates', () => expect(() => offerEndsAt('15/01/2027')).toThrow());
  it('writes the date in words', () => expect(longDate('2027-01-15')).toBe('15 January 2027'));
});
