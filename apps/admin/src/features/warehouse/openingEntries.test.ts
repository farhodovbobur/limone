import { describe, expect, it } from 'vitest';
import type { Product, ProductVariant } from '../catalog/api/productsApi';
import {
  addCreated,
  addVariant,
  chosenVariantIds,
  countUnits,
  documentLines,
  entryTotal,
  type OpeningEntry,
} from './openingEntries';

const variant = (id: number) => ({ id, sku: `SKU-${id}` }) as ProductVariant;
const product = (id: number) => ({ id, name: `P${id}` }) as Product;

describe('addVariant', () => {
  it('starts a line at one', () => {
    const e = addVariant([], variant(1));
    expect(e).toHaveLength(1);
    expect(entryTotal(e[0])).toBe(1);
  });

  it('raises the count instead of starting a second line', () => {
    const e = addVariant(addVariant([], variant(1)), variant(1));
    expect(e).toHaveLength(1);
    expect(entryTotal(e[0])).toBe(2);
  });

  it('finds a variant that lives inside a created group', () => {
    const base = addCreated([], product(9), [variant(1), variant(2)], 0);
    const e = addVariant(base, variant(2));
    expect(e).toHaveLength(1);
    expect(entryTotal(e[0])).toBe(1);
    expect(documentLines(e)).toEqual([{ variantId: 2, qty: 1 }]);
  });

  it('opens the group it just counted into, so the change is visible', () => {
    const base = addCreated([], product(9), [variant(1)], 0);
    const collapsed = base.map((e) => ({
      ...e,
      expanded: false,
    })) as OpeningEntry[];
    const e = addVariant(collapsed, variant(1));
    expect(e[0].kind === 'group' && e[0].expanded).toBe(true);
  });
});

describe('documentLines', () => {
  it('leaves out what was not counted rather than posting a zero', () => {
    const entries = addCreated([], product(9), [variant(1), variant(2)], 0);
    const group = entries[0];
    if (group.kind !== 'group') throw new Error('expected a group');
    group.quantities = { 1: 4, 2: null };
    expect(documentLines(entries)).toEqual([{ variantId: 1, qty: 4 }]);
  });

  it('refuses a zero the API would refuse anyway', () => {
    const entries: OpeningEntry[] = [
      { kind: 'row', key: 'v1', variant: variant(1), qty: 0 },
    ];
    expect(documentLines(entries)).toEqual([]);
  });

  it('adds up the pieces across rows and groups', () => {
    let entries = addVariant([], variant(1));
    entries = addVariant(entries, variant(1));
    entries = addCreated(entries, product(9), [variant(5)], 0);
    const group = entries[1];
    if (group.kind !== 'group') throw new Error('expected a group');
    group.quantities = { 5: 10 };
    expect(countUnits(entries)).toBe(12);
    expect(documentLines(entries)).toHaveLength(2);
  });
});

describe('chosenVariantIds', () => {
  it('counts a plain line', () => {
    expect([...chosenVariantIds(addVariant([], variant(1)))]).toEqual([1]);
  });

  it('counts every variant of a created group, priced or not', () => {
    const entries = addCreated([], product(9), [variant(1), variant(2)], 0);

    expect([...chosenVariantIds(entries)].sort()).toEqual([1, 2]);
  });

  it('is empty for an empty receipt', () => {
    expect(chosenVariantIds([]).size).toBe(0);
  });
});
