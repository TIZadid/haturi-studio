import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import { normalizePhone as sitePhone } from '../../src/lib/order';

// Runs orders/apps-script.gs against fake Google services, so the order flow is tested without a real sheet.
const source = readFileSync('orders/apps-script.gs', 'utf8');
const campaigns = {
  finisher: {
    slug: 'finisher', product: 'medal-hanger', orderPrefix: 'HS-FIN', code: 'ASHTOBORNO2026', regularPrice: 1650,
    offerPrice: 1500, delivery: { inside: 100, outside: 150 }, maxQty: 5, endsAt: '2099-01-15T18:00:00.000Z',
  },
};

function load(opts: { campaigns?: object; mailThrows?: boolean; fetchFails?: boolean } = {}) {
  const sheets: Record<string, unknown[][]> = {};
  const mails: { to: string; subject: string; body: string }[] = [];
  const props = new Map<string, string>();
  const cache = new Map<string, string>();
  const range = { setValues: () => range, setFontWeight: () => range, setBackground: () => range, setDataValidation: () => range };
  const validation = { requireValueInList: () => validation, setAllowInvalid: () => validation, build: () => ({}) };
  const sandbox: Record<string, unknown> = {
    console: { log() {}, error() {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (n: string) => (sheets[n] ? sheet(n) : null),
        insertSheet: (n: string) => { sheets[n] = []; return sheet(n); },
        getUrl: () => 'https://docs.google.com/spreadsheets/d/test',
      }),
      flush() {},
      newDataValidation: () => validation,
    },
    MailApp: { sendEmail: (m: { to: string; subject: string; body: string }) => { if (opts.mailThrows) throw new Error('quota'); mails.push(m); } },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: (k: string) => cache.get(k) ?? null, put: (k: string, v: string) => cache.set(k, v), remove: (k: string) => cache.delete(k) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props.get(k) ?? null, setProperty: (k: string, v: string) => props.set(k, v) }) },
    UrlFetchApp: {
      fetch: () => {
        if (opts.fetchFails) throw new Error('offline');
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify(opts.campaigns ?? campaigns) };
      },
    },
    Utilities: { formatDate: () => '2026-12-20 10:30:00' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s: string) => ({ body: s, setMimeType() { return this; } }) },
  };
  function sheet(n: string) {
    return {
      appendRow: (row: unknown[]) => sheets[n].push(row),
      getRange: () => range, setFrozenRows() {}, setColumnWidth() {}, getMaxRows: () => 1000,
    };
  }
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  const post = (d: object) => JSON.parse((sandbox.doPost as (e: object) => { body: string })({ postData: { contents: JSON.stringify(d) } }).body);
  return { post, sheets, mails, props, sandbox };
}

const order = (extra: object = {}) => ({
  campaign: 'finisher', requestId: crypto.randomUUID(), name: 'Rafi Ahmed', phone: '+880 1712-345678', area: 'outside',
  district: 'Sylhet', address: 'House 4, Road 2, Zindabazar', quantity: 2, coupon: 'ASHTOBORNO2026', note: '', website: '', ...extra,
});

describe('apps script', () => {
  let s: ReturnType<typeof load>;
  beforeEach(() => { s = load(); });

  it('writes an order row in the spec column order, priced by the server', () => {
    const out = s.post(order({ quantity: 2, offerPrice: 1 }));
    expect(out).toEqual({ ok: true, orderId: 'HS-FIN-0001', total: 3150 });
    const rows = s.sheets.ASHTOBORNO2026;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(['2026-12-20 10:30:00', 'HS-FIN-0001', "'Rafi Ahmed", "'01712345678", 'Outside Dhaka', "'Sylhet",
      "'House 4, Road 2, Zindabazar", 2, 150, 3150, 'ASHTOBORNO2026', '', 'Pending call']);
  });

  it('counts order IDs up per campaign', () => {
    s.post(order());
    s.post(order({ area: 'inside', district: 'ignored', quantity: 1 }));
    const third = s.post(order());
    expect(third.orderId).toBe('HS-FIN-0003');
    expect(s.sheets.ASHTOBORNO2026[1][5]).toBe('');
    expect(s.sheets.ASHTOBORNO2026[1][9]).toBe(1600);
  });

  it('a retried request gets the same order back and writes nothing new', () => {
    const o = order();
    const a = s.post(o);
    const b = s.post(o);
    expect(b.orderId).toBe(a.orderId);
    expect(s.sheets.ASHTOBORNO2026).toHaveLength(1);
  });

  it('emails the owner each order', () => {
    s.post(order());
    expect(s.mails).toHaveLength(1);
    expect(s.mails[0].to).toBe('owner@example.com');
    expect(s.mails[0].subject).toContain('HS-FIN-0001');
    expect(s.mails[0].body).toContain('01712345678');
    expect(s.mails[0].body).toContain('৳3150');
  });

  it('keeps the order when the email fails', () => {
    const t = load({ mailThrows: true });
    expect(t.post(order()).ok).toBe(true);
    expect(t.sheets.ASHTOBORNO2026).toHaveLength(1);
  });

  it('drops honeypot orders silently', () => {
    expect(s.post(order({ website: 'http://spam' })).ok).toBe(true);
    expect(s.sheets.ASHTOBORNO2026).toBeUndefined();
  });

  it.each([
    [{ phone: '12345' }, 'phone'],
    [{ coupon: 'FREE' }, 'coupon'],
    [{ quantity: 6 }, 'quantity'],
    [{ quantity: 0 }, 'quantity'],
    [{ area: 'mars' }, 'area'],
    [{ district: '' }, 'district'],
    [{ name: ' ' }, 'name'],
    [{ address: 'x' }, 'address'],
    [{ campaign: 'nope' }, 'campaign'],
  ])('rejects %o', (bad, error) => {
    expect(s.post(order(bad))).toMatchObject({ ok: false, error });
    expect(s.sheets.ASHTOBORNO2026).toBeUndefined();
  });

  it('refuses orders after the offer ends', () => {
    const t = load({ campaigns: { finisher: { ...campaigns.finisher, endsAt: '2020-01-01T00:00:00.000Z' } } });
    expect(t.post(order())).toMatchObject({ ok: false, error: 'ended' });
  });

  it('cannot be tricked into writing a formula', () => {
    s.post(order({ name: '=HYPERLINK("x")', note: '+1' }));
    expect(s.sheets.ASHTOBORNO2026[0][2]).toBe(`'=HYPERLINK("x")`);
    expect(s.sheets.ASHTOBORNO2026[0][11]).toBe("'+1");
  });

  it('falls back to the last good prices when the site is unreachable', () => {
    s.props.set('campaigns', JSON.stringify(campaigns));
    const t = load({ fetchFails: true });
    expect(t.post(order()).ok).toBe(false); // nothing saved yet
    t.props.set('campaigns', JSON.stringify(campaigns));
    expect(t.post(order()).ok).toBe(true);
  });

  it('answers a JSON error instead of crashing on bad input', () => {
    const body = (s.sandbox.doPost as (e: object) => { body: string })({ postData: { contents: 'not json' } }).body;
    expect(JSON.parse(body)).toMatchObject({ ok: false, error: 'server' });
  });

  it('normalises phones exactly like the site', () => {
    const gsPhone = s.sandbox.normalizePhone as (v: string) => string;
    for (const v of ['01712345678', '+8801712345678', '০১৭১২৩৪৫৬৭৮', '0171234567', '02712345678', '1712345678'])
      expect(gsPhone(v) || null).toBe(sitePhone(v));
  });
});
