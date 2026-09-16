import { computeMarkup } from '@contract/pricing/markup';
import { describe, expect, it } from 'vitest';
import { marginPercent } from './margin';

describe('margin', () => {
  it('is smaller than the markup that produced it', () => {
    expect(computeMarkup(113_750, 87_500).percent).toBe(30);
    expect(marginPercent(113_750, 87_500)).toBe(23.08);
  });

  it('reads zero when the price is the cost — the unknown-cost convention', () => {
    expect(marginPercent(87_500, 87_500)).toBe(0);
  });

  it('goes negative below cost rather than hiding it', () => {
    expect(marginPercent(80_000, 100_000)).toBe(-25);
  });

  it('says unknown rather than zero when there is nothing to compare with', () => {
    expect(marginPercent(113_750, null)).toBeNull();
    expect(marginPercent(0, 50)).toBeNull();
  });
});
