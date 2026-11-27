import { describe, expect, it } from 'vitest';
import { createRenderGate } from '../../src/scripts/three/render-gate';

describe('render gate', () => {
  it('renders while animating', () => {
    const gate = createRenderGate({ idleAfterMs: 1500 });
    expect(gate.shouldRender(1000, true)).toBe(true);
  });
  it('keeps rendering until idle after a poke', () => {
    const gate = createRenderGate({ idleAfterMs: 1500 });
    gate.poke(0);
    expect(gate.shouldRender(500, false)).toBe(true);
    expect(gate.shouldRender(1600, false)).toBe(false);
  });
  it('a new poke restarts the window', () => {
    const gate = createRenderGate({ idleAfterMs: 1500 });
    gate.poke(0);
    gate.poke(1400);
    expect(gate.shouldRender(2800, false)).toBe(true);
  });
  it('rests when nothing has ever happened', () => {
    const gate = createRenderGate({ idleAfterMs: 1500 });
    expect(gate.shouldRender(5000, false)).toBe(false);
  });
});
