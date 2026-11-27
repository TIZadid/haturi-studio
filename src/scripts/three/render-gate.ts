/** Decides whether the viewer needs a new frame: always while something moves, and for a short while after any input. */
export function createRenderGate(opts: { idleAfterMs: number }) {
  let last = -Infinity;
  return {
    poke(now: number) { last = now; },
    shouldRender(now: number, animating: boolean) { return animating || now - last < opts.idleAfterMs; },
  };
}
