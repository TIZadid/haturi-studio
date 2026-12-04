# Haturi Studio — Project Context

Read this before making changes. The **visual identity changed on 2026-11-30** (see "Identity" below). It replaces the look described in `../website-handoff/README.md`. That file's content rules still hold: voice, no prices, product facts.

## The business

Haturi Studio is a small Dhaka-based maker of minimal pieces, made one at a time. It started with wood (teak) and will add other materials: metal mirrors, lamps and more. Keep studio-level copy material-neutral; material claims belong on each product page. **How things are made:** every piece is drawn by hand first; woodwork is done by hand, and metal (stainless steel and other metals) is cut by machine and laser. So studio-wide copy never says "handmade", "made by hand" or "one at a time" (a brand-rules test enforces it); a product says how it is made through `made:` in its frontmatter (e.g. `Handmade in Dhaka`, default `Made in Dhaka`). The studio line is "Designed and made in Dhaka". "Haturi" means hammer, but the owner does not want that said on the site.

Pieces can be grouped into **families** (`src/config/families.ts`, `family` in a product's frontmatter). The owner has more pieces in production, and the Medal Hanger will get variations, but **don't put unreleased products or variations on the site, and don't invent product names or copy**: wait until the owner gives them. Keep the home page about the studio as a whole, not one product.

- **Medal Hanger** `HTR—MH` — for runners. Solid teak (Shegun), 14 × 6 in board, two 12 in rails, holds 16+ medals.
- **Grid Shelf** `HTR—GS` — for collectors. Solid teak (Shegun), 23 × 23 in, 4 × 4 grid, 16 cups, customisable (the only piece where we say so publicly). Older posts call it "Cup Shelf".

The current wooden pieces are solid teak (Shegun). Never mention Shill Karai. No dates on the site.

Voice: calm, honest, dry. Short lines. No exclamation marks, no hype, no urgency.

## Current direction (decided 2026-10-02)

- **Static site**: Astro 5, TypeScript, GSAP + ScrollTrigger, Lenis, Three.js (lazy-loaded procedural 3D models), Astro view transitions. Fonts self-hosted via Fontsource.
- **Hosting**: Cloudflare Worker serving `dist/` as static assets (`wrangler.jsonc`), free tier. See `DEPLOY.md`.
- **Ordering**: Instagram (`ig.me/m/haturistudio`) and Messenger (`m.me/haturistudio`) DMs. No cart, no checkout, **no prices on the site**.
- **Products**: one folder per product in `src/content/products/<slug>/`. See `PRODUCTS.md`.
- **Campaign pages (added 2026-12-04)**: one-off offer pages behind printed QR codes, e.g. `/finisher` for Ashtoborno Marathon 2026 finishers. One folder per campaign in `src/content/campaigns/<url>/` (copy `_template`), rendered by `src/pages/[campaign].astro` with the lean `layouts/Campaign.astro` (no GSAP, Lenis or Three, so it is fast on mobile data). They are the **only** place prices appear: noindex, out of the sitemap, never linked from the site. Their copy lives in the campaign's markdown, which may say "handmade" for a handmade product. Orders go to a Google Sheet through the Apps Script in `orders/` (setup guide: `orders/SETUP.md`; endpoint in `site.orderEndpoint`). The script reads prices from `/campaigns.json`, so the markdown is the single source of truth. **A printed URL never changes**: never rename or delete a campaign folder, and add each printed slug to `PRINTED` in `tests/build/campaigns.test.ts`. After `validUntil` the page shows its `ended` line by itself. `/finisher` is the owner's **reusable** URL for race-finisher offers: each new event edits that folder's content (tag, code, prices, dates) rather than making a new folder, unless two events overlap. Its orders all land in the `finisher` sheet tab, told apart by the coupon column.
- **Later, not now**: a Django backend for orders/payments (cart, bKash, Steadfast) may come as a separate app. Don't build toward it in this repo.

## Identity (2026-11-30)

The owner asked for a new identity: modern, retro and tactile, with paper, cut-outs and playful interactions. It should still be easy for anyone to use.

- **Logo and hammer animation: unchanged.** Never redraw the mark. Keep the hover strike and the hero intro. The hero title uses `--mark-ink`, the mark's own brown, so the two match.
- **Colours:** palette tokens in `src/styles/tokens.css`. Grounds are bone, buttercream, brass, soot and brick (toned a shade darker on 2026-11-30 at the owner's request). Cut-out colours are peach, sand, rust, cocoa, moss, pine, mist and ink-blue. The teak `accent-2` ramp stays, because the 3D wood is drawn from it.
- **Type:** Bagel Fat One (`--font-display`, wordmarks and big headings), Bricolage Grotesque (headings and body), small uppercase labels in bold Bricolage (`.mono`, `--font-label`; the owner had Space Mono removed, so no monospace face anywhere), Shrikhand (`.script`, small accents only).
- **Paper:** section grounds get grain from `public/paper-grain.svg`, laid *behind* the content and never over photos. Cards are rounded (`--radius-card`). Shadows come only from `--paper-shadow*`.
- **Cut-outs:** `src/lib/cutouts.ts` (pure SVG paths), used through `components/paper/` (`Cutout`, `Sunburst`, `Torn`).
- **Home interactions:**
  - draggable hero cut-outs;
  - a hover-list catalogue with a preview (swatch cards on phones);
  - the photo drift;
  - "On the bench" (`Workbench.astro`): a knolling flat-lay of drawn tools around the cream mark on brick, which straighten as it scrolls in;
  - a drifting band of cut-out tiles (decoration only: the owner's pattern references are not a product, so no feature or copy implies they are);
  - the order dial.
- **3D models stay** (medal hanger and grid shelf), each on a sunburst stage on its product page.
- **Photos:** never upscale. Product pages have two galleries: `gallery` (the piece itself, studio shots first) and `owners` (photos from people who own it, "On their walls", last). `Annotated` caps a close-up at its real pixel width. Open gallery strips show the whole photo at 4:5.

## Working rules

1. One task at a time; keep diffs small and scoped.
2. Stop and ask before adding a dependency or changing scope.
3. Tests first: `npm test` (unit + brand rules), `npm run test:build`, `npm run test:e2e` (Playwright, desktop + mobile).
4. Colours, fonts and shadows only via tokens in `src/styles/tokens.css`. The brand-rules test enforces it.
5. Node 20 (`nvm use`). The system Node is too old.

## Plan

`docs/superpowers/plans/2026-10-02-haturi-website.md` (spec alongside in `docs/superpowers/specs/`).
