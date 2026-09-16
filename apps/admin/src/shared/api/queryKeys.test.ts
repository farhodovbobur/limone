import { hashKey } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { qk } from './queryKeys';

const collide = (a: readonly unknown[], b: readonly unknown[]) =>
  hashKey(a) === hashKey(b);

describe('query keys', () => {
  it('keeps the receipt form and the issue form apart', () => {
    expect(
      collide(qk.variants(undefined, false), qk.variants(undefined, true)),
    ).toBe(false);
  });

  it('keeps a filtered balances read apart from an unfiltered one', () => {
    expect(
      collide(
        qk.balances({ limit: 200 }),
        qk.balances({ limit: 200, inStock: true }),
      ),
    ).toBe(false);
  });

  it('treats an absent filter as an omitted one', () => {
    expect(collide(qk.balances(), qk.balances({ productId: undefined }))).toBe(
      true,
    );
    expect(collide(qk.products(), qk.products({}))).toBe(true);
  });

  it('keeps one variant’s balance apart from the balances list', () => {
    expect(collide(qk.balance(7), qk.balances({ variantId: 7 }))).toBe(false);
    expect(collide(qk.balance(7), qk.balance(8))).toBe(false);
  });

  it('separates two dates on the price list', () => {
    expect(collide(qk.prices('2026-09-01'), qk.prices('2026-09-02'))).toBe(
      false,
    );
  });

  it('starts every key with the resource name a mutation invalidates', () => {
    expect(qk.balances()[0]).toBe('balances');
    expect(qk.balance(7)[0]).toBe('balances');
    expect(qk.movements()[0]).toBe('movements');
    expect(qk.prices('2026-09-01')[0]).toBe('prices');
    expect(qk.variants()[0]).toBe('variants');
    expect(qk.products()[0]).toBe('products');
  });
});
