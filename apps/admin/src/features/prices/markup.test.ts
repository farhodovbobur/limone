import { computeMarkup } from '@contract/pricing/markup';
import { round2 } from '@contract/shared/money';
import { describe, expect, it } from 'vitest';

const priceFromPercent = (cost: number, percent: number) =>
  round2(cost * (1 + percent / 100));
const priceFromFixed = (cost: number, fixed: number) => round2(cost + fixed);

describe('markup calculator', () => {
  it('round-trips a percent through the price the API will store', () => {
    const price = priceFromPercent(87_500, 30);
    expect(price).toBe(113_750);
    expect(computeMarkup(price, 87_500).percent).toBe(30);
  });

  it('round-trips a fixed markup the same way', () => {
    const price = priceFromFixed(87_500, 26_250);
    expect(price).toBe(113_750);
    expect(computeMarkup(price, 87_500).fixed).toBe(26_250);
  });

  it('reads zero markup when the cost equals the price', () => {
    expect(computeMarkup(113_750, 113_750)).toEqual({ fixed: 0, percent: 0 });
  });

  it('says unknown rather than zero when there is no cost to compare with', () => {
    expect(computeMarkup(113_750, null)).toEqual({
      fixed: null,
      percent: null,
    });
    expect(computeMarkup(113_750, 0)).toEqual({ fixed: null, percent: null });
  });

  it('goes negative below cost rather than hiding it', () => {
    expect(computeMarkup(80_000, 100_000)).toEqual({
      fixed: -20_000,
      percent: -20,
    });
  });
});
