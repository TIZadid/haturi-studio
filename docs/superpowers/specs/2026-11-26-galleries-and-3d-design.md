# Galleries rework + 3D viewer smoothness — design

Date: 2026-11-26. Size: a small project (two components replaced, one perf fix).

## Intent

The owner feels the two photo galleries are the flat part of the site. Bring in the
feel of two SonoJS components (infinite-drift, hover-gallery) where they fit, without
adding things for their own sake. Separately, the 3D model stutters when it first appears.

## Goals

1. Home "Lived with." section: replace the bento grid with a slow infinite drift of
   every product photo.
2. Product page "[In place]" section: replace the pinned sideways scroll with a
   hover gallery (strips that open into one large photo).
3. 3D viewer appears smoothly, with no frame hitch during the fade-in, and costs less per frame.

## Non-goals / anti-goals

- No React, Tailwind, motion, lucide or SonoJS CSS in the site. No new dependencies.
- No rounded tiles, glows, shadows, gradients, grayscale or chromatic effects (brand law).
- Must not feel busy or salesy. Slow, calm motion; never autoplay-cycling.
- No change to how the 3D models look.

## Approaches considered

1. **Native rebuild in Astro + TS + GSAP (chosen by owner).** Copy the behaviour, not
   the files. Zero deps, brand tokens enforced, light pages. Cost: no SonoJS updates.
2. Install via `sonojs add` with `@astrojs/react` islands. Exact components, but adds
   React, Tailwind, motion, lucide and a competing stylesheet; radius and glow would need overriding.

## Design

### A. Drift (home, `Bento.astro` replaced by `Drift.astro`)

- Same head: `[In place] / NN photos`, hairline, "Lived with."
- Two rows on desktop and phone, built from the existing interleaved tile list (hero +
  gallery of every product), split alternately between the rows. Each row's set is duplicated once for a seamless loop.
- Real DOM `<a>` tiles with Astro `<Picture>` (avif/webp, responsive), so links,
  alt text and the `VIEW` cursor keep working. Square corners, 4:5 tiles, mono name label on hover (as now).
- Motion: rows move in opposite directions at a slow base speed on the GSAP ticker.
  Scroll velocity briefly speeds the rows up, then they ease back. Horizontal drag
  moves a row with inertia. Vertical page scroll on touch is untouched (`touch-action: pan-y`). Hovering a row slows it.
- Pauses when off screen or the tab is hidden.
- Reduced motion: no drift. Each row is a normal horizontal scroller.

### B. Hover gallery (product, `Gallery.astro` rewritten)

- Same head: `[In place] / NN photos`, dark ground.
- Desktop: a row of strips at a fixed height (`min(70svh, 640px)`). The active strip
  grows (flex about 5.8 vs 1) and its neighbours turn slightly away (rotateY ±24°,
  perspective 1000px), animated with GSAP. Hover, focus or click opens a strip. Leaving the row closes it, with the first strip open by default so it never looks empty.
- Caption on the open strip: mono `01 / 04` plus the photo's alt sentence, low in the
  frame on a flat scrim (layout system 5, "mono on photo").
- Phones (<900px): strips stack vertically. Tapping one opens it to its 4:5 height; one is open at a time.
- Keyboard: strips are buttons (`aria-pressed`); arrows move focus, Enter/Space opens, Escape returns to the default.
- Reduced motion: same layout, instant changes, no rotation.

### C. 3D viewer smoothness (`ModelViewer.astro`, `viewer.ts`)

Measure first: a Performance trace of the reveal on the product page, before and after.

- Start downloading the viewer chunk as soon as the browser is idle after load, not at 200px from the viewport.
- Build the scene, then compile shaders before the first visible frame (`renderer.compileAsync`), and render one frame before setting `data-ready`, so the fade runs on a warm GPU.
- Cap the pixel ratio at 1.5. Render the static wall/board shadow once and update it only while something moves.
- Render on demand: draw only while the model sways, animates, or is dragged or damping. Otherwise skip frames.

## Builder's calls

Exact speeds and easing, the drag inertia constant, the hover-slow factor, how the rows
are split, and the e2e test updates (the pinned-gallery tests go away; new tests check
that tiles link, the gallery responds to keyboard, and the reduced-motion fallbacks work).
`npm test`, `npm run test:build` and `npm run test:e2e` must pass. Brand-rules test unchanged.
