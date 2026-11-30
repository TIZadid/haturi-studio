/**
 * Product families. A family is a kind of piece (Medal Hanger, Lamp); its variants are the product
 * folders that belong to it. A family with no variants yet is shown as "in the workshop".
 * A product that names no family stands as its own, after the listed ones, so a new folder always shows.
 */
export interface Family { id: string; name: string; audience: string; line: string }
interface Groupable { id: string; data: { order: number; name: string; audience: string; tagline: string; family?: string } }

export function groupFamilies<T extends Groupable>(families: readonly Family[], products: readonly T[]) {
  const all = [...families];
  for (const p of products) {
    if (p.data.family) {
      if (!families.some((f) => f.id === p.data.family)) throw new Error(`Product "${p.id}" names family "${p.data.family}", which is not in src/config/families.ts`);
    } else if (!all.some((f) => f.id === p.id)) {
      all.push({ id: p.id, name: p.data.name, audience: p.data.audience, line: p.data.tagline });
    }
  }
  return all.map((f) => {
    const variants = products
      .filter((p) => (p.data.family ?? p.id) === f.id)
      .sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
    return { ...f, variants, inWorkshop: variants.length === 0 };
  });
}
