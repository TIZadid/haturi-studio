# Galleries rework + 3D smoothness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Smooth 3D viewer reveal, a hover-strip gallery on product pages, and a two-row infinite photo drift on the home page, all native (no new deps).

**Architecture:** Pure logic (wrapping, inertia, strip state) lives in small `src/lib/*.ts` modules covered by vitest. Astro components render real `<Picture>` markup; a page-scoped `onPage()` script drives motion with GSAP (`gsap.ticker`, `gsap.to`). The viewer keeps its structure but gains warm-up, a render-on-demand loop and lower per-frame cost.

**Tech Stack:** Astro 5, TypeScript, GSAP 3.15, Three.js 0.180, vitest, Playwright (desktop 1440×900 + Pixel 7).

**Spec:** `docs/superpowers/specs/2026-11-26-galleries-and-3d-design.md`

## Global Constraints

- No new dependencies. No React, Tailwind, motion, lucide or SonoJS CSS.
- Colours, fonts and radii only via `src/styles/tokens.css` tokens (brand-rules test enforces this).
- Zero radius on photos. No box-shadow, glow, gradient, grayscale or chromatic effects.
- Labels are IBM Plex Mono caps via `.mono`; numbers use `pad2()`; `[BRACKETS]` and ` / ` separators.
- Every motion has a `prefers-reduced-motion: reduce` fallback; use `gsap.matchMedia()` like the existing components.
- All page scripts register through `onPage()` from `src/scripts/motion/lifecycle.ts` and return a cleanup (view transitions).
- Node 20: prefix commands with `export PATH=$HOME/.nvm/versions/node/v20.20.2/bin:$PATH`.
- Done means `npm test`, `npm run test:build` and `npm run test:e2e` all pass.

## Review Focus

1. **Touch scroll over the drift or gallery on phones:** a vertical swipe must still scroll the page (`touch-action: pan-y`, no `preventDefault` on vertical moves). Test in Task 3 and Task 2.
2. **View-transition navigation away and back:** no doubled tickers, listeners or canvases. Test in Task 3 (navigate home → product → home, then exactly one ticker callback, which is checked with a `data-drift-running` count).
3. **Product with 1 or 2 gallery photos** (the `_template` and `minimal-product` fixture): the gallery must still render without rotation glitches. Test in Task 2 via `npm run test:build` (minimal-product fixture).
4. **Clicking a drift tile after dragging:** a drag must not open the link; a still click must. Test in Task 3.
5. **WebGL off / viewer chunk fails:** the photo stays and nothing throws (existing `webgl-off.spec.ts`), and the idle prefetch must not break it. Rerun in Task 1.

---

### Task 1: 3D viewer appears smoothly

**Files:**
- Modify: `src/components/ModelViewer.astro` (script block)
- Modify: `src/scripts/three/viewer.ts`
- Create: `src/scripts/three/render-gate.ts`
- Test: `tests/unit/render-gate.test.ts`, `tests/e2e/viewer.spec.ts`

**Interfaces:**
- Produces: `createRenderGate(opts: { idleAfterMs: number }): { poke(now: number): void; shouldRender(now: number, animating: boolean): boolean }`. This is a pure helper: render while `animating`, or until `idleAfterMs` after the last `poke`.

- [ ] **Step 1: Measure the baseline.** Run `npm run build && npm run preview`, open `/products/medal-hanger` in Chrome DevTools > Performance, scroll to the viewer, and record. Note the longest main-thread task between the IntersectionObserver firing and `data-ready`, and the frame time at idle. Write both numbers into the commit message later.
- [ ] **Step 2: Write the failing unit tests** in `tests/unit/render-gate.test.ts`:
  - `renders while animating`: `shouldRender(1000, true) === true` with no poke.
  - `keeps rendering until idle after a poke`: poke(0), `shouldRender(500, false) === true`, `shouldRender(1600, false) === false` with `idleAfterMs: 1500`.
  - `a new poke restarts the window`: poke(0), poke(1400), `shouldRender(2800, false) === true`.
- [ ] **Step 3: Run it.** Run `npx vitest run tests/unit/render-gate.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 4: Implement `createRenderGate`** in `src/scripts/three/render-gate.ts`.
- [ ] **Step 5: Change `viewer.ts`:**
  - `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`.
  - `key.shadow.autoUpdate = false`, and set `key.shadow.needsUpdate = true` only on frames where the gate renders and the model is animating.
  - After building the scene and before `loop()`: `await renderer.compileAsync(scene, camera)`, call `resize()`, render one frame, then `requestAnimationFrame(() => { el.dataset.ready = '' })`.
  - The loop renders only when `gate.shouldRender(now, animating)`. `animating` is true while the idle sway is active (`performance.now() - lastInput > 3000 && !reduced`) or the model reports motion. Add `animating(): boolean` to `ModelHandle` in `models/types.ts`: true while any medal or cup is dropping or swinging, or the shake is running. Implement it in both models.
  - `controls.addEventListener('change', () => gate.poke(performance.now()))`, and poke on pointerdown, pick, reset and resize.
- [ ] **Step 6: Prefetch the chunk at idle in `ModelViewer.astro`.** If `[data-viewer]` exists, call `requestIdleCallback(() => import('../scripts/three/viewer'))`, falling back to `setTimeout(..., 1500)`. Keep the IntersectionObserver mount as it is.
- [ ] **Step 7: Add an e2e test** in `viewer.spec.ts`, `viewer stops drawing when idle and nothing moves`. Emulate `reducedMotion: 'reduce'` (no sway), wait for `data-ready`, then wait 2.5s. Read `renderer.info.render.frame` from `el.__viewerDebug`, which is set only when `import.meta.env.DEV` or `?debug3d` is present, and assert that it stops growing across 1s.
- [ ] **Step 8: Run the tests.** Run `npx vitest run && npx playwright test tests/e2e/viewer.spec.ts tests/e2e/webgl-off.spec.ts`. Expected: PASS.
- [ ] **Step 9: Measure again** (same trace as Step 1). The longest task during the reveal must be shorter than the baseline and the fade must show no dropped frames. If it isn't better, stop and report.
- [ ] **Step 10: Commit** with the message `perf: 3D viewer warms up before it fades in and rests when idle (before Xms → after Yms)`.

### Task 2: Product page hover gallery

**Files:**
- Create: `src/lib/strips.ts`
- Rewrite: `src/components/Gallery.astro`
- Test: `tests/unit/strips.test.ts`; modify `tests/e2e/product.spec.ts:11`, `tests/e2e/review4.spec.ts:52-59` (the old slider test goes away)

**Interfaces:**
- Produces: `nextStrip(count: number, current: number, key: 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End'): number`, which wraps around, and `stripTilt(index: number, active: number): number`, which returns degrees (`index < active` → 24, `>` → -24, `=` → 0).

- [ ] **Step 1: Write the failing unit tests:** `nextStrip(4, 3, 'ArrowRight') === 0`, `nextStrip(4, 0, 'ArrowLeft') === 3`, `nextStrip(4, 2, 'Home') === 0`, `nextStrip(4, 1, 'End') === 3`, `nextStrip(1, 0, 'ArrowRight') === 0`; `stripTilt(0, 2) === 24`, `stripTilt(3, 2) === -24`, `stripTilt(2, 2) === 0`.
- [ ] **Step 2: Run them.** Run `npx vitest run tests/unit/strips.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `src/lib/strips.ts`.**
- [ ] **Step 4: Write the failing e2e tests** in `product.spec.ts`:
  - `gallery opens a strip on hover and shows its caption` (desktop): hover strip 3, then it has `aria-pressed="true"` and its caption `03 / 0N` is visible. Strip 1 then has `aria-pressed="false"`.
  - `gallery is keyboard operable` (desktop): focus strip 1, press ArrowRight and Enter, and strip 2 is pressed. Escape returns to strip 1.
  - `gallery strips stack on phones and open on tap` (mobile): strip boxes are vertically stacked (`b2.y > b1.y + b1.height - 1`); tapping strip 2 makes it taller than strip 1.
  - `vertical swipe over the gallery scrolls the page` (mobile): use the same CDP touch pattern as `viewer.spec.ts`.
  - Replace `[data-gallery-track] figure` counts with `[data-strip]` counts.
- [ ] **Step 5: Run them.** Run `npx playwright test tests/e2e/product.spec.ts`. Expected: the new tests FAIL.
- [ ] **Step 6: Rewrite `Gallery.astro`.**
  - Same props, same `[In place] / NN photos` head, and `data-ground="dark"`.
  - Each photo is a `<button data-strip aria-pressed aria-label={alt}>` holding a `<Picture>` (widths `[480, 960, 1440]`, sizes `(min-width: 900px) 60vw, 92vw`) plus a caption `<span class="mono">` with `{pad2(i+1)} / {pad2(n)}` and the alt text on `var(--scrim)`. The caption only shows on the open strip.
  - Desktop (≥900px): a flex row, height `min(70svh, 640px)`, gap `var(--space-2)`, `perspective: 1000px`. Strips use `flex: 1`, and the open one uses `flex: 5.8` (min width 280px; closed strips 60px).
  - GSAP animates `flexGrow` and `rotateY: stripTilt(i, active)` with `duration: 0.6, ease: 'expo.out'`. Strip 0 is open by default. Mouse leaving the row returns to strip 0.
  - Phones: a vertical stack. Closed strips are 88px tall and the open one is `aspect-ratio: 4/5`. Tap opens. No rotation.
  - Reduced motion: same layout, instant (`gsap.set`), no rotation.
- [ ] **Step 7: Run the tests.** Run `npx vitest run && npm run test:build && npx playwright test tests/e2e/product.spec.ts tests/e2e/review4.spec.ts`. Expected: PASS.
- [ ] **Step 8: Check it visually.** Take screenshots at desktop and mobile for both products (Grid Shelf has 5 photos, Medal Hanger 4), and check square corners and no shadows.
- [ ] **Step 9: Commit** with the message `feat: product photos open as hover strips`.

### Task 3: Home page infinite drift

**Files:**
- Create: `src/lib/drift.ts`
- Create: `src/components/Drift.astro`; delete `src/components/Bento.astro`
- Modify: `src/pages/index.astro` (swap `Bento` for `Drift`)
- Test: `tests/unit/drift.test.ts`; modify `tests/e2e/review2.spec.ts:52-59`, `tests/e2e/home.spec.ts:7`

**Interfaces:**
- Produces:
  - `wrapOffset(x: number, loopWidth: number): number`: returns a value in `(-loopWidth, 0]`.
  - `stepDrift(s: DriftState, dt: number, o: { base: number; dir: 1 | -1; hoverSlow: number; friction: number }): DriftState`, with `type DriftState = { x: number; v: number; boost: number; hovered: boolean; dragging: boolean }`.
  - `splitRows<T>(items: T[]): [T[], T[]]`: alternating split.
- Section id stays `bento` so the existing anchors and test ids hold. Tiles keep `data-bento-tile`.

- [ ] **Step 1: Write the failing unit tests:**
  - `wrapOffset(-1250, 1000) === -250`, `wrapOffset(30, 1000) === -970`, `wrapOffset(0, 1000) === 0`.
  - `stepDrift` with no input moves `x` by `base * dir * dt`.
  - Hovered moves by `base * hoverSlow * dt`.
  - While dragging, `x` is unchanged by base speed.
  - After the drag ends, `v` decays toward 0 over steps (`|v|` strictly decreasing).
  - `boost` decays toward 0.
  - `splitRows([1,2,3,4,5])` deep-equals `[[1,3,5],[2,4]]`.
- [ ] **Step 2: Run them.** Run `npx vitest run tests/unit/drift.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `src/lib/drift.ts`.**
- [ ] **Step 4: Write the failing e2e tests:**
  - Update the `review2` bento test to select `#bento a[data-bento-tile]`. Count ≥ 8 unique hrefs as before; count unique `href+img alt` pairs, since tiles are duplicated for the loop.
  - `drift rows move on their own` (desktop): the first row's transform `x` changes over 1s.
  - `drift stays still with reduced motion`: emulate `reducedMotion: 'reduce'`; transform unchanged over 1s, and the row is horizontally scrollable (`scrollWidth > clientWidth`).
  - `dragging a drift row does not open a link, a click does` (desktop): drag 200px, URL unchanged; click a tile, URL is `/products/...`.
  - `vertical swipe over the drift scrolls the page` (mobile): CDP touch pattern.
  - `drift does not double up after navigating away and back`: home → product → back; `document.querySelectorAll('[data-drift-running]').length === 2` (one per row).
  - In `home.spec.ts:7` the id list is unchanged.
- [ ] **Step 5: Run them.** Run `npx playwright test tests/e2e/home.spec.ts tests/e2e/review2.spec.ts`. Expected: the new tests FAIL.
- [ ] **Step 6: Build `Drift.astro`.**
  - Reuse Bento's interleaved tile list (same code, cap 12), then `splitRows`. Render each row's tiles twice (the second copy `aria-hidden="true"` and `tabindex="-1"`).
  - Same head as Bento: `[In place] / N photos`, rule, "Lived with."
  - Tiles are 4:5 `<a>` elements, height `clamp(220px, 32vw, 420px)`, gap `var(--space-4)`, square corners, with the mono name label shown on hover (Bento's styles).
  - Rows are full-bleed (outside `.wrap`), `touch-action: pan-y`.
  - Motion (no reduced motion): one `gsap.ticker` callback per row runs `stepDrift`, then sets `transform: translate3d(wrapOffset(x, loopWidth)px,0,0)`. Use `base` 30 px/s, `dir` +1 for row 1 and -1 for row 2, `hoverSlow` 0.25, `friction` 4/s.
  - `ScrollTrigger.create({ onUpdate: (self) => boost = clamp(self.getVelocity() / 10, -300, 300) })` boosts both rows.
  - Pointer drag uses pointer events with horizontal intent detection: only take over once `|dx| > |dy|` and `|dx| > 6`. On release, set `v` from the last pointer velocity. Suppress the click on the tile if the pointer moved more than 6px.
  - Pause the ticker work when the section is off screen (IntersectionObserver) or `document.hidden`.
  - Mark rows with `data-drift-running` while active, and remove that and the ticker callbacks in cleanup.
  - Reduced motion: no ticker; rows become `overflow-x: auto` with scroll-snap, like the old phone gallery.
- [ ] **Step 7: Swap it in.** Replace `Bento` in `index.astro` and delete `Bento.astro`.
- [ ] **Step 8: Run all the tests.** Run `npm test && npm run test:build && npm run test:e2e`. Expected: all PASS (`dist-budget` included).
- [ ] **Step 9: Check it visually** at desktop and mobile; check the rows loop with no visible seam or jump.
- [ ] **Step 10: Commit** with the message `feat: home photos drift in two slow rows`.
