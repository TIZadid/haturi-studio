// Pure order logic shared by campaign pages and their tests. The Apps Script (orders/apps-script.gs)
// repeats the same rules on the server, which is the one that decides; keep the two in step.

export type Area = 'inside' | 'outside';

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Turns any Bangladeshi mobile number into 01XXXXXXXXX, or null when it is not one.
 *  Accepts +880 / 880 / 0088 prefixes, spaces and dashes, and Bangla digits. */
export function normalizePhone(input: string): string | null {
  let s = [...String(input ?? '')].map((c) => {
    const i = BANGLA_DIGITS.indexOf(c);
    return i >= 0 ? String(i) : c;
  }).join('');
  s = s.replace(/[\s\-().]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('00')) s = s.slice(2);
  if (s.startsWith('880')) s = s.slice(3);
  if (/^1\d{9}$/.test(s)) s = `0${s}`;
  return /^01[3-9]\d{8}$/.test(s) ? s : null;
}

export interface Pricing { offerPrice: number; regularPrice?: number; delivery: Record<Area, number>; maxQty: number }

export function clampQty(n: number, max: number): number {
  return Number.isFinite(n) ? Math.min(max, Math.max(1, Math.round(n))) : 1;
}

export function quote(p: Pricing, qty: number, area: Area | '') {
  const q = clampQty(qty, p.maxQty);
  const items = p.offerPrice * q;
  // what the same pieces cost at the regular price, and so how much the offer takes off
  const regular = Math.max(items, (p.regularPrice ?? p.offerPrice) * q);
  const delivery = area ? p.delivery[area] : 0;
  return { qty: q, regular, saved: regular - items, items, delivery, total: items + delivery };
}

/** ৳1,500 — Bangladeshi grouping (1,00,000), Latin digits. */
export const taka = (n: number) => `৳${n.toLocaleString('en-IN')}`;

/** The offer runs to the end of its last day in Dhaka; this is the first instant it is over. */
export function offerEndsAt(validUntil: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) throw new Error(`validUntil must be YYYY-MM-DD, got ${validUntil}`);
  const end = new Date(`${validUntil}T00:00:00+06:00`);
  end.setUTCDate(end.getUTCDate() + 1);
  return end;
}

/** "15 January 2027" */
export function longDate(validUntil: string): string {
  const [y, m, d] = validUntil.split('-').map(Number);
  const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  return `${d} ${month} ${y}`;
}
