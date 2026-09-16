import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { Currency } from '@contract/shared/enums/currency.enum';
import type { ProvisionInput } from './api/productsApi';

export interface VariantGroup {
  key: string;
  colorId: number | null;
  color2Id: number | null;
  sizeIds: number[];
}

export interface PriceDraft {
  cost: number | null;
  price: number | null;
}

export interface ProductDraft {
  name: string;
  code: string;
  categoryId: number | null;
  brandId: number | null;
  notes: string;
  translations: { uz: string; ru: string; en: string };
  groups: VariantGroup[];
  currency: Currency;
  prices: Record<string, PriceDraft>;
  lastBulk: PriceDraft | null;
  scannedCode: string | null;
  attachTo: string | null;
}

export interface DraftVariant {
  key: string;
  groupKey: string;
  sizeId: number;
  colorId: number;
  color2Id: number | null;
}

export const variantKey = (
  sizeId: number,
  colorId: number,
  color2Id: number | null,
) => `${sizeId}:${colorId}:${color2Id ?? ''}`;

export const blankGroup = (key: string): VariantGroup => ({
  key,
  colorId: null,
  color2Id: null,
  sizeIds: [],
});

export const blankDraft = (
  scannedCode: string | null = null,
): ProductDraft => ({
  name: '',
  code: '',
  categoryId: null,
  brandId: null,
  notes: '',
  translations: { uz: '', ru: '', en: '' },
  groups: [blankGroup('g1')],
  currency: Currency.UZS,
  prices: {},
  lastBulk: null,
  scannedCode,
  attachTo: null,
});

export function draftVariants(groups: VariantGroup[]): DraftVariant[] {
  const seen = new Set<string>();
  const out: DraftVariant[] = [];
  for (const group of groups) {
    if (group.colorId === null) continue;
    for (const sizeId of group.sizeIds) {
      const key = variantKey(sizeId, group.colorId, group.color2Id);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        key,
        groupKey: group.key,
        sizeId,
        colorId: group.colorId,
        color2Id: group.color2Id,
      });
    }
  }
  return out;
}

export const nameOk = (name: string) =>
  catalogFields.productName.safeParse(name.trim()).success;

export const halfFilledGroups = (groups: VariantGroup[]): VariantGroup[] =>
  groups.filter((g) => g.colorId === null && g.sizeIds.length > 0);

export const canCreate = (draft: ProductDraft, variants: DraftVariant[]) =>
  nameOk(draft.name) &&
  variants.length > 0 &&
  halfFilledGroups(draft.groups).length === 0;

export const halfPriced = (
  draft: ProductDraft,
  variants: DraftVariant[],
): string[] =>
  variants
    .filter((v) => {
      const p = draft.prices[v.key];
      return p !== undefined && (p.cost === null) !== (p.price === null);
    })
    .map((v) => v.key);

export function applyBulk(
  prices: Record<string, PriceDraft>,
  variants: DraftVariant[],
  value: PriceDraft,
  last: PriceDraft | null,
): { prices: Record<string, PriceDraft>; lastBulk: PriceDraft; kept: number } {
  let kept = 0;
  const spread = (
    current: number | null,
    incoming: number | null,
    previous: number | null | undefined,
  ) => {
    if (incoming === null) return current;
    if (current === null || current === previous || current === incoming) {
      return incoming;
    }
    kept += 1;
    return current;
  };

  const next = { ...prices };
  for (const v of variants) {
    const row = prices[v.key] ?? { cost: null, price: null };
    next[v.key] = {
      cost: spread(row.cost, value.cost, last?.cost),
      price: spread(row.price, value.price, last?.price),
    };
  }

  return {
    prices: next,
    lastBulk: {
      cost: value.cost ?? last?.cost ?? null,
      price: value.price ?? last?.price ?? null,
    },
    kept,
  };
}

const localeNames = (
  translations: ProductDraft['translations'],
): Record<string, string> => {
  const named: Record<string, string> = {};
  for (const [locale, name] of Object.entries(translations)) {
    const trimmed = name.trim();
    if (trimmed) named[locale] = trimmed;
  }
  return named;
};

export function provisionBody(
  draft: ProductDraft,
  variants: DraftVariant[],
  date: string,
  mayPrice: boolean,
): ProvisionInput {
  const rows = !mayPrice
    ? []
    : variants
        .map((v) => {
          const p = draft.prices[v.key];
          return p && p.cost !== null && p.price !== null
            ? {
                sizeId: v.sizeId,
                colorId: v.colorId,
                color2Id: v.color2Id,
                cost: p.cost,
                price: p.price,
              }
            : null;
        })
        .filter((r) => r !== null);

  return {
    product: {
      name: draft.name.trim(),
      code: draft.code.trim() || null,
      categoryId: draft.categoryId,
      brandId: draft.brandId,
      notes: draft.notes.trim() || null,
      translations: localeNames(draft.translations),
      isActive: true,
    },
    groups: draft.groups
      .filter((g) => g.colorId !== null && g.sizeIds.length > 0)
      .map((g) => ({
        colorId: g.colorId as number,
        color2Id: g.color2Id,
        sizeIds: g.sizeIds,
      })),
    prices: rows.length ? { currency: draft.currency, date, rows } : undefined,
  };
}
