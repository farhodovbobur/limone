import { Currency } from '@contract/shared/enums/currency.enum';
import { describe, expect, it } from 'vitest';
import type { PriceFormValues } from './price-form.schema';
import type { RateFormValues } from '../../rates/schemas/rate-form.schema';

const emptyPrice: PriceFormValues = {
  variantId: null,
  date: '2026-09-05',
  currency: Currency.UZS,
  cost: null,
  price: null,
};

const filledPrice: PriceFormValues = {
  ...emptyPrice,
  variantId: 7,
  cost: 50_000,
  price: 90_000,
  note: 'autumn list',
};

const emptyRate: RateFormValues = { date: '2026-09-05', rate: null };

describe('the shape a price form actually holds', () => {
  it('starts every number box empty', () => {
    expect([emptyPrice.variantId, emptyPrice.cost, emptyPrice.price]).toEqual([
      null,
      null,
      null,
    ]);
    expect(emptyRate.rate).toBeNull();
  });

  it('takes the note only once one is typed', () => {
    expect(emptyPrice.note).toBeUndefined();
    expect(filledPrice.note).toBe('autumn list');
  });
});
