/**
 * Paper cut-out shapes in the spirit of Matisse's late cut-outs: blossoms, fronds, berries, coral.
 * Each is one SVG path in a 100 x 100 tile, built from a few curves so it reads as cut by hand.
 * Pure and deterministic, so the server and the browser draw exactly the same thing.
 */
import { mulberry32 } from './random';

export const CUTOUTS = ['blossom', 'leaf', 'frond', 'berries', 'coral', 'kelp', 'sun', 'pebble', 'sprig'] as const;
export type CutoutName = (typeof CUTOUTS)[number];

type P = [number, number];
const c = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
const pt = ([x, y]: P) => `${c(x)} ${c(y)}`;
const polar = (cx: number, cy: number, r: number, a: number): P => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

/** A pointed petal from `from` to `tip`, `width` wide at its middle. */
function petal(from: P, tip: P, width: number): string {
  const [x0, y0] = from, [x1, y1] = tip;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
  const l: P = [mx + nx * width, my + ny * width], r: P = [mx - nx * width, my - ny * width];
  return `M${pt(from)} Q${pt(l)} ${pt(tip)} Q${pt(r)} ${pt(from)} Z`;
}

/** A circle drawn with four cubic arcs. */
function disc(cx: number, cy: number, r: number): string {
  const k = 0.5523 * r;
  return `M${pt([cx + r, cy])} C${pt([cx + r, cy + k])} ${pt([cx + k, cy + r])} ${pt([cx, cy + r])} `
    + `C${pt([cx - k, cy + r])} ${pt([cx - r, cy + k])} ${pt([cx - r, cy])} `
    + `C${pt([cx - r, cy - k])} ${pt([cx - k, cy - r])} ${pt([cx, cy - r])} `
    + `C${pt([cx + k, cy - r])} ${pt([cx + r, cy - k])} ${pt([cx + r, cy])} Z`;
}

/** A smooth closed outline through `points`, curving through each edge's midpoint. */
function smooth(points: P[]): string {
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const n = points.length;
  let d = `M${pt(mid(points[n - 1], points[0]))}`;
  for (let i = 0; i < n; i++) d += ` Q${pt(points[i])} ${pt(mid(points[i], points[(i + 1) % n]))}`;
  return `${d} Z`;
}

const shapes: Record<CutoutName, () => string> = {
  blossom: () => Array.from({ length: 8 }, (_, i) => petal([50, 50], polar(50, 50, 44, (i / 8) * Math.PI * 2 - Math.PI / 2), 11)).join(' '),
  // a fig leaf: one broad pointed blade and two side lobes
  leaf: () => [petal([50, 96], [50, 6], 30), petal([50, 74], [8, 34], 17), petal([50, 74], [92, 34], 17)].join(' '),
  frond: () => {
    const parts = [petal([50, 98], [50, 4], 5)];
    for (let i = 0; i < 5; i++) {
      const y = 82 - i * 15, reach = 40 - i * 5;
      parts.push(petal([50, y], [50 - reach, y - 14], 7), petal([50, y - 4], [50 + reach, y - 18], 7));
    }
    return parts.join(' ');
  },
  berries: () => {
    const spots: [number, number, number][] = [[30, 22, 13], [56, 16, 11], [76, 32, 13], [40, 44, 14], [66, 56, 13], [26, 66, 12], [50, 74, 12], [78, 78, 10], [22, 88, 8]];
    return spots.map(([x, y, r]) => disc(x, y, r)).join(' ');
  },
  coral: () => {
    const base: P = [50, 98];
    const tips: P[] = [[14, 30], [28, 8], [50, 4], [70, 12], [88, 34], [36, 40], [66, 44]];
    return tips.map((t, i) => petal(i > 4 ? [50, 70] : base, t, 5)).join(' ');
  },
  kelp: () => {
    // a ribbon of seaweed, waving as it rises
    const left: P[] = [], right: P[] = [];
    for (let i = 0; i <= 8; i++) {
      const y = 98 - i * 12, w = 10 + Math.sin(i * 0.9) * 4, x = 50 + Math.sin(i * 1.1) * 18;
      left.push([x - w, y]); right.unshift([x + w, y]);
    }
    return smooth([...left, ...right]);
  },
  sun: () => {
    const pts: P[] = [];
    for (let i = 0; i < 28; i++) pts.push(polar(50, 50, i % 2 ? 30 : 47, (i / 28) * Math.PI * 2));
    return `M${pts.map(pt).join(' L')} Z`;
  },
  pebble: () => {
    const rand = mulberry32(21);
    return smooth(Array.from({ length: 9 }, (_, i) => polar(50, 50, 34 + rand() * 12, (i / 9) * Math.PI * 2)));
  },
  sprig: () => {
    const parts = [petal([50, 98], [52, 6], 3)];
    for (let i = 0; i < 4; i++) {
      const y = 84 - i * 20, side = i % 2 ? 1 : -1;
      parts.push(disc(50 + side * 20, y - 6, 11));
    }
    return parts.join(' ') + ' ' + disc(52, 10, 9);
  },
};

const cache = new Map<CutoutName, string>();
export function cutout(name: CutoutName): string {
  let d = cache.get(name);
  if (!d) { d = shapes[name](); cache.set(name, d); }
  return d;
}

/** The pattern colours, as token names, paired so the shape always stands out from its tile. */
export const TILE_PAIRS: [ground: string, shape: string][] = [
  ['--bone', '--peach'], ['--bone', '--sand'], ['--peach', '--rust'], ['--bone', '--cocoa'],
  ['--bone', '--moss'], ['--butter', '--pine'], ['--bone', '--mist'], ['--mist', '--ink-blue'],
  ['--sand', '--cocoa'], ['--brick', '--peach'], ['--pine', '--butter'], ['--soot', '--sand'],
];
