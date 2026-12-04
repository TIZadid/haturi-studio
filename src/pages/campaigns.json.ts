import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { offerEndsAt } from '../lib/order';

// The order script reads prices from here, so a campaign's markdown file is the only place they live.
export const GET: APIRoute = async () => {
  const campaigns = await getCollection('campaigns');
  const out = Object.fromEntries(campaigns.map(({ id, data }) => [id, {
    slug: id,
    product: data.product.id,
    orderPrefix: data.orderPrefix,
    code: data.code,
    regularPrice: data.regularPrice,
    offerPrice: data.offerPrice,
    delivery: data.delivery,
    maxQty: data.maxQty,
    endsAt: offerEndsAt(data.validUntil).toISOString(),
  }]));
  return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json' } });
};
