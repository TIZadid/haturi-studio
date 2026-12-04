import { z } from 'astro/zod';
import { reference } from 'astro:content';

export const CAMPAIGN_GLOB = '[!_]*/index.md';

// A campaign is a one-off offer page at /<folder name>, usually behind a printed QR code.
// Its prices are the only prices on the site, so it is never linked from the site or indexed.
export function campaignSchema<I extends z.ZodTypeAny>(image: () => I) {
  return z.object({
    product: reference('products'),
    // order IDs read <prefix>-0001, <prefix>-0002 ...
    orderPrefix: z.string().regex(/^HS-[A-Z]{2,5}$/, 'Use the form HS-XXX'),
    tag: z.string().min(1),
    headline: z.string().min(1),
    subline: z.string().min(1),
    bangla: z.string().optional(),
    regularPrice: z.number().int().positive(),
    offerPrice: z.number().int().positive(),
    priceLabel: z.string().min(1),
    code: z.string().regex(/^[A-Z0-9]{4,20}$/, 'Codes are upper-case letters and digits'),
    // last day of the offer, Asia/Dhaka; the page closes itself at midnight after it
    // (YAML reads a bare 2027-01-15 as a date at UTC midnight; it is turned back into the plain day)
    validUntil: z.union([z.string(), z.date()])
      .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v))
      .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Write the date as YYYY-MM-DD')),
    points: z.array(z.string().min(1)).min(1).max(4),
    delivery: z.object({ inside: z.number().int().nonnegative(), outside: z.number().int().nonnegative() }),
    maxQty: z.number().int().min(1).max(20).default(5),
    // photos for the gallery; leave out to use the product's own photos
    photos: z.array(z.object({ src: image(), alt: z.string().min(1) })).optional(),
    reassure: z.string().min(1),
    thanks: z.string().min(1),
    ended: z.string().min(1),
  }).refine((c) => c.offerPrice < c.regularPrice, { message: 'offerPrice must be below regularPrice', path: ['offerPrice'] });
}
