import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { PRODUCT_GLOB, productSchema } from './lib/product-schema';
import { CAMPAIGN_GLOB, campaignSchema } from './lib/campaign-schema';

const products = defineCollection({
  loader: glob({
    pattern: PRODUCT_GLOB,
    base: './src/content/products',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) => productSchema(image),
});

// one folder per campaign; the folder name is the page's URL and never changes once printed
const campaigns = defineCollection({
  loader: glob({
    pattern: CAMPAIGN_GLOB,
    base: './src/content/campaigns',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) => campaignSchema(image),
});

export const collections = { products, campaigns };
