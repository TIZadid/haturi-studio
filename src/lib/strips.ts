export type StripKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

/** Which strip keyboard focus moves to. Arrows wrap around. */
export function nextStrip(count: number, current: number, key: StripKey): number {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const step = key === 'ArrowRight' ? 1 : -1;
  return (current + step + count) % count;
}

/** Degrees a strip turns: its neighbours lean away from the open one. */
export function stripTilt(index: number, active: number): number {
  return index < active ? 24 : index > active ? -24 : 0;
}
