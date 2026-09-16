import { describe, expect, it } from 'vitest';
import {
  applyBulk,
  blankDraft,
  blankGroup,
  canCreate,
  draftVariants,
  halfFilledGroups,
  halfPriced,
  nameOk,
  provisionBody,
  variantKey,
  type ProductDraft,
} from './newProduct';

const withGroups = (
  groups: {
    colorId: number | null;
    color2Id?: number | null;
    sizeIds: number[];
  }[],
): ProductDraft => ({
  ...blankDraft(),
  groups: groups.map((g, i) => ({
    key: `g${i}`,
    colorId: g.colorId,
    color2Id: g.color2Id ?? null,
    sizeIds: g.sizeIds,
  })),
});

const variantsOf = (draft: ProductDraft) => draftVariants(draft.groups);
const halfOf = (draft: ProductDraft) => halfFilledGroups(draft.groups);

describe('draftVariants', () => {
  it('multiplies each group’s colour by its own sizes', () => {
    const v = variantsOf(withGroups([{ colorId: 1, sizeIds: [10, 20, 30] }]));
    expect(v).toHaveLength(3);
    expect(v.map((x) => x.sizeId)).toEqual([10, 20, 30]);
  });

  it('keeps groups separate rather than crossing them', () => {
    const v = variantsOf(
      withGroups([
        { colorId: 1, sizeIds: [10, 20] },
        { colorId: 2, sizeIds: [30] },
      ]),
    );
    expect(v).toHaveLength(3);
    expect(v.filter((x) => x.colorId === 2)).toHaveLength(1);
  });

  it('counts an overlap once, the way the API will store it', () => {
    const v = variantsOf(
      withGroups([
        { colorId: 1, sizeIds: [10, 20] },
        { colorId: 1, sizeIds: [20, 30] },
      ]),
    );
    expect(v).toHaveLength(3);
  });

  it('treats a second colour as part of the identity', () => {
    const v = variantsOf(
      withGroups([
        { colorId: 1, sizeIds: [10] },
        { colorId: 1, color2Id: 2, sizeIds: [10] },
      ]),
    );
    expect(v).toHaveLength(2);
  });

  it('produces nothing from a group with no colour', () => {
    expect(variantsOf(withGroups([{ colorId: null, sizeIds: [10] }]))).toEqual(
      [],
    );
  });

  it('names the half-filled group so the count can be explained', () => {
    const draft = withGroups([{ colorId: null, sizeIds: [10] }]);
    expect(halfOf(draft)).toHaveLength(1);
    expect(halfOf({ ...draft, groups: [blankGroup('g1')] })).toEqual([]);
  });
});

describe('canCreate', () => {
  const named = (draft: ProductDraft) => ({ ...draft, name: 'Koylak' });

  it('wants a name, and one the API would take', () => {
    const draft = withGroups([{ colorId: 1, sizeIds: [10] }]);

    expect(canCreate(draft, variantsOf(draft))).toBe(false);
    expect(canCreate(named(draft), variantsOf(draft))).toBe(true);
  });

  it('refuses a Cyrillic name, because the SKU is built from it', () => {
    const draft = {
      ...withGroups([{ colorId: 1, sizeIds: [10] }]),
      name: 'Кофта',
    };

    expect(nameOk(draft.name)).toBe(false);
    expect(canCreate(draft, variantsOf(draft))).toBe(false);
  });

  it('refuses a garment with no variant — the endpoint takes groups.min(1)', () => {
    const draft = named(withGroups([{ colorId: null, sizeIds: [] }]));

    expect(canCreate(draft, variantsOf(draft))).toBe(false);
  });

  it('refuses while a group has sizes but no colour', () => {
    const draft = named(
      withGroups([
        { colorId: 1, sizeIds: [10] },
        { colorId: null, sizeIds: [20] },
      ]),
    );

    expect(variantsOf(draft)).toHaveLength(1);
    expect(canCreate(draft, variantsOf(draft))).toBe(false);
  });
});

describe('halfPriced', () => {
  it('names the rows provisionBody would have to drop', () => {
    const draft = withGroups([{ colorId: 1, sizeIds: [10, 20, 30, 40] }]);
    const [whole, costOnly, priceOnly, empty] = variantsOf(draft);
    draft.prices[whole.key] = { cost: 100, price: 130 };
    draft.prices[costOnly.key] = { cost: 100, price: null };
    draft.prices[priceOnly.key] = { cost: null, price: 130 };
    draft.prices[empty.key] = { cost: null, price: null };

    expect(halfPriced(draft, variantsOf(draft))).toEqual([
      costOnly.key,
      priceOnly.key,
    ]);
  });
});

describe('applyBulk', () => {
  const draft = withGroups([{ colorId: 1, sizeIds: [10, 20, 30] }]);
  const variants = variantsOf(draft);
  const [xs, m, xxl] = variants.map((v) => v.key);

  it('fills every row the first time', () => {
    const res = applyBulk({}, variants, { cost: 500, price: 650 }, null);

    expect(Object.values(res.prices)).toEqual([
      { cost: 500, price: 650 },
      { cost: 500, price: 650 },
      { cost: 500, price: 650 },
    ]);
    expect(res.kept).toBe(0);
  });

  it('keeps a typed exception and says so', () => {
    const typed = { [xs]: { cost: 300, price: 400 } };

    const res = applyBulk(typed, variants, { cost: 500, price: 650 }, null);

    expect(res.prices[xs]).toEqual({ cost: 300, price: 400 });
    expect(res.prices[m]).toEqual({ cost: 500, price: 650 });
    expect(res.kept).toBe(2);
  });

  it('moves what it filled itself when spread again', () => {
    const first = applyBulk({}, variants, { cost: 500, price: 650 }, null);
    const edited = { ...first.prices, [xxl]: { cost: 700, price: 650 } };

    const second = applyBulk(
      edited,
      variants,
      { cost: 550, price: 700 },
      first.lastBulk,
    );

    expect(second.prices[m]).toEqual({ cost: 550, price: 700 });
    expect(second.prices[xxl]).toEqual({ cost: 700, price: 700 });
    expect(second.kept).toBe(1);
  });

  it('leaves the half the bar was not given', () => {
    const typed = { [xs]: { cost: null, price: 900 } };

    const res = applyBulk(typed, variants, { cost: 500, price: null }, null);

    expect(res.prices[xs]).toEqual({ cost: 500, price: 900 });
    expect(res.prices[m]).toEqual({ cost: 500, price: null });
    expect(res.lastBulk).toEqual({ cost: 500, price: null });
  });
});

describe('provisionBody', () => {
  const DATE = '2026-09-02';
  const priced = (draft: ProductDraft, cost: number, price: number) => {
    const variants = variantsOf(draft);
    return {
      ...draft,
      prices: Object.fromEntries(variants.map((v) => [v.key, { cost, price }])),
    };
  };

  it('trims the name and sends an empty code as null', () => {
    const draft = {
      ...withGroups([{ colorId: 1, sizeIds: [10] }]),
      name: '  Koylak  ',
      code: '   ',
    };

    const body = provisionBody(draft, variantsOf(draft), DATE, true);

    expect(body.product.name).toBe('Koylak');
    expect(body.product.code).toBeNull();
  });

  it('sends the catalogue page’s own fields', () => {
    const draft: ProductDraft = {
      ...withGroups([{ colorId: 1, sizeIds: [10] }]),
      name: 'Koylak',
      notes: '  from the sample rail  ',
      translations: { uz: '', ru: '  Кофта  ', en: '' },
    };

    const body = provisionBody(draft, variantsOf(draft), DATE, true);

    expect(body.product.notes).toBe('from the sample rail');
    expect(body.product.translations).toEqual({ ru: 'Кофта' });
  });

  it('always creates the garment in use', () => {
    const draft = {
      ...withGroups([{ colorId: 1, sizeIds: [10] }]),
      name: 'Koylak',
    };

    expect(
      provisionBody(draft, variantsOf(draft), DATE, true).product.isActive,
    ).toBe(true);
  });

  it('sends the Uzbek name when it was typed apart from the key', () => {
    const draft: ProductDraft = {
      ...withGroups([{ colorId: 1, sizeIds: [10] }]),
      name: 'Koylak-A1',
      translations: { uz: "Ko'ylak", ru: '', en: '' },
    };

    const body = provisionBody(draft, variantsOf(draft), DATE, true);

    expect(body.product.name).toBe('Koylak-A1');
    expect(body.product.translations).toEqual({ uz: "Ko'ylak" });
  });

  it('sends nothing extra for the receipt’s modal, which types none of it', () => {
    const draft = {
      ...withGroups([{ colorId: 1, sizeIds: [10] }]),
      name: 'Koylak',
    };

    const body = provisionBody(draft, variantsOf(draft), DATE, true);

    expect(body.product.notes).toBeNull();
    expect(body.product.translations).toEqual({});
  });

  it('leaves out a group that would build nothing', () => {
    const draft = withGroups([
      { colorId: 1, sizeIds: [10] },
      { colorId: null, sizeIds: [20] },
      { colorId: 2, sizeIds: [] },
    ]);

    const body = provisionBody(draft, variantsOf(draft), DATE, true);

    expect(body.groups).toEqual([
      { colorId: 1, color2Id: null, sizeIds: [10] },
    ]);
  });

  it('omits the price block entirely when nothing is priced', () => {
    const draft = withGroups([{ colorId: 1, sizeIds: [10] }]);

    const body = provisionBody(draft, variantsOf(draft), DATE, true);

    expect(body.prices).toBeUndefined();
  });

  it('sends no prices when the caller may not set them', () => {
    const draft = priced(withGroups([{ colorId: 1, sizeIds: [10] }]), 5, 9);

    expect(
      provisionBody(draft, variantsOf(draft), DATE, false).prices,
    ).toBeUndefined();
  });

  it('addresses each price by the triple its variant is built from', () => {
    const draft = priced(
      withGroups([{ colorId: 3, color2Id: 4, sizeIds: [10, 20] }]),
      50000,
      90000,
    );

    const body = provisionBody(draft, variantsOf(draft), DATE, true);

    expect(body.prices).toEqual({
      currency: draft.currency,
      date: DATE,
      rows: [
        { sizeId: 10, colorId: 3, color2Id: 4, cost: 50000, price: 90000 },
        { sizeId: 20, colorId: 3, color2Id: 4, cost: 50000, price: 90000 },
      ],
    });
  });

  it('drops a half-filled row rather than sending a zero', () => {
    const draft = withGroups([{ colorId: 1, sizeIds: [10, 20] }]);
    const full = {
      ...draft,
      prices: {
        [variantKey(10, 1, null)]: { cost: 5, price: 9 },
        [variantKey(20, 1, null)]: { cost: 5, price: null },
      },
    };

    const body = provisionBody(full, variantsOf(full), DATE, true);

    expect(body.prices?.rows).toHaveLength(1);
    expect(body.prices?.rows[0].sizeId).toBe(10);
  });
});
