export type DriftState = { x: number; v: number; boost: number; hovered: boolean; dragging: boolean; paused?: boolean };
export type DriftOptions = { base: number; dir: 1 | -1; hoverSlow: number; friction: number };

/** Keeps a row's offset inside one loop, (-loopWidth, 0], so a doubled row never shows its seam. */
export function wrapOffset(x: number, loopWidth: number): number {
  let r = x % loopWidth;
  if (r > 0) r -= loopWidth;
  return r + 0; // turns -0 into 0
}

/** One tick of a drifting row: the base drift (slower when hovered), a fling that fades, and a scroll boost that fades. */
export function stepDrift(s: DriftState, dt: number, o: DriftOptions): DriftState {
  const fade = Math.exp(-o.friction * dt);
  if (s.dragging || s.paused) return { ...s, v: s.dragging ? s.v : 0, boost: s.boost * fade };
  const base = o.base * (s.hovered ? o.hoverSlow : 1);
  const x = s.x + (base * o.dir + s.v + s.boost * o.dir) * dt;
  return { ...s, x, v: s.v * fade, boost: s.boost * fade };
}

/** Deals items into two rows in pairs (1 2 to the first, 3 4 to the second, ...). */
export function splitRows<T>(items: T[]): [T[], T[]] {
  return [items.filter((_, i) => i % 4 < 2), items.filter((_, i) => i % 4 >= 2)];
}
