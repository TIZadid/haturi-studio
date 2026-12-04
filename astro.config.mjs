import { readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// campaign pages (src/content/campaigns/<url>) carry prices and are reached only by QR code: keep them out of the sitemap
const campaigns = readdirSync(new URL('./src/content/campaigns', import.meta.url), { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name);
const isCampaign = (page) => campaigns.some((c) => new URL(page).pathname.replace(/\/$/, '') === `/${c}`);

export default defineConfig({
  site: 'https://haturi-studio.zlabz.workers.dev',
  trailingSlash: 'never',
  integrations: [sitemap({ filter: (page) => !isCampaign(page) && !page.endsWith('/campaigns.json') })],
  vite: {
    build: { assetsInlineLimit: 0 },
    // three is imported lazily; pre-bundle it so the dev server never serves a stale optimized dep
    optimizeDeps: { include: ['three', 'three/examples/jsm/controls/OrbitControls.js', 'gsap', 'gsap/ScrollTrigger', 'lenis'] },
  },
});
