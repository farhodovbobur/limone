import { describe, expect, it } from 'vitest';
import { Currency } from '@contract/shared/enums/currency.enum';
import type { PriceListRow } from '../prices/api/pricesApi';
import type { Balance } from '../warehouse/api/warehouseApi';
import { summarise } from './summarise';

const balance = (variantId: number, qty: number) =>
  ({ id: variantId, variantId, qty, variant: { id: variantId } }) as Balance;

const price = (
  variantId: number,
  cost: string,
  currency = Currency.UZS,
  rate: string | null = null,
) =>
  ({
    variant: { id: variantId },
    price: { cost, currency, rate },
  }) as PriceListRow;

describe('summarise', () => {
  it('adds up the shelves and values them at cost', () => {
    const s = summarise(
      [balance(1, 10), balance(2, 4)],
      [price(1, '87500.00'), price(2, '50000.00')],
      true,
    );
    expect(s.pieces).toBe(14);
    expect(s.stocked).toBe(2);
    expect(s.valueUzs).toBe(10 * 87_500 + 4 * 50_000);
    expect(s.unvalued).toBe(0);
  });

  it('converts a USD cost through the rate frozen that day', () => {
    const s = summarise(
      [balance(1, 3)],
      [price(1, '10.00', Currency.USD, '12650.00')],
      true,
    );
    expect(s.valueUzs).toBe(3 * 10 * 12_650);
  });

  it('leaves stock unvalued rather than counting it as free', () => {
    const s = summarise(
      [balance(1, 5), balance(2, 7)],
      [price(1, '100.00')],
      true,
    );
    expect(s.valueUzs).toBe(500);
    expect(s.unvalued).toBe(1);
  });

  it('refuses to value a USD price written on a day with no rate', () => {
    const s = summarise(
      [balance(1, 3)],
      [price(1, '10.00', Currency.USD, null)],
      true,
    );
    expect(s.valueUzs).toBe(0);
    expect(s.unvalued).toBe(1);
  });

  it('does not count an empty shelf as an unvalued one', () => {
    const s = summarise([balance(1, 0)], [], true);
    expect(s.unvalued).toBe(0);
    expect(s.stocked).toBe(0);
  });

  it('values nothing for a role that may not read prices', () => {
    const s = summarise([balance(1, 5)], [price(1, '100.00')], false);
    expect(s.valueUzs).toBe(0);
    expect(s.pieces).toBe(5);
  });

  it('puts the thinnest shelves first and caps the list at ten', () => {
    const many = Array.from({ length: 15 }, (_, i) => balance(i + 1, 15 - i));
    const s = summarise(many, [], true);
    expect(s.lowest).toHaveLength(10);
    expect(s.lowest[0].qty).toBe(1);
    expect(s.lowest.at(-1)?.qty).toBe(10);
  });
});
