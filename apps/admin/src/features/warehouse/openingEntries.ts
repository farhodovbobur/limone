import type { Product, ProductVariant } from '../catalog/api/productsApi';

export interface RowEntry {
  kind: 'row';
  key: string;
  variant: ProductVariant;
  qty: number | null;
}

export interface GroupEntry {
  kind: 'group';
  key: string;
  product: Product;
  isNew: boolean;
  variants: ProductVariant[];
  quantities: Record<number, number | null>;
  expanded: boolean;
  priced: number;
}

export type OpeningEntry = RowEntry | GroupEntry;

export const entryTotal = (entry: OpeningEntry): number =>
  entry.kind === 'row'
    ? (entry.qty ?? 0)
    : Object.values(entry.quantities).reduce<number>((s, q) => s + (q ?? 0), 0);

export function addVariant(
  entries: OpeningEntry[],
  variant: ProductVariant,
): OpeningEntry[] {
  const inGroup = entries.some(
    (e) => e.kind === 'group' && e.variants.some((v) => v.id === variant.id),
  );
  if (inGroup) {
    return entries.map((e) =>
      e.kind === 'group' && e.variants.some((v) => v.id === variant.id)
        ? {
            ...e,
            expanded: true,
            quantities: {
              ...e.quantities,
              [variant.id]: (e.quantities[variant.id] ?? 0) + 1,
            },
          }
        : e,
    );
  }

  const existing = entries.find(
    (e) => e.kind === 'row' && e.variant.id === variant.id,
  );
  if (existing) {
    return entries.map((e) =>
      e.kind === 'row' && e.variant.id === variant.id
        ? { ...e, qty: (e.qty ?? 0) + 1 }
        : e,
    );
  }

  return [...entries, { kind: 'row', key: `v${variant.id}`, variant, qty: 1 }];
}

export function addCreated(
  entries: OpeningEntry[],
  product: Product,
  variants: ProductVariant[],
  priced: number,
): OpeningEntry[] {
  return [
    ...entries,
    {
      kind: 'group',
      key: `p${product.id}`,
      product,
      isNew: true,
      variants,
      quantities: {},
      expanded: true,
      priced,
    },
  ];
}

export function documentLines(
  entries: OpeningEntry[],
): { variantId: number; qty: number }[] {
  const out: { variantId: number; qty: number }[] = [];
  for (const entry of entries) {
    if (entry.kind === 'row') {
      if (entry.qty && entry.qty > 0) {
        out.push({ variantId: entry.variant.id, qty: entry.qty });
      }
      continue;
    }
    for (const variant of entry.variants) {
      const qty = entry.quantities[variant.id];
      if (qty && qty > 0) out.push({ variantId: variant.id, qty });
    }
  }
  return out;
}

export const countUnits = (entries: OpeningEntry[]) =>
  documentLines(entries).reduce((sum, l) => sum + l.qty, 0);

export const chosenVariantIds = (entries: OpeningEntry[]): Set<number> => {
  const ids = new Set<number>();
  for (const entry of entries) {
    if (entry.kind === 'row') {
      ids.add(entry.variant.id);
      continue;
    }
    for (const variant of entry.variants) {
      ids.add(variant.id);
    }
  }
  return ids;
};
