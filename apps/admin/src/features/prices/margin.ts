import { round2 } from '@contract/shared/money';

export const marginPercent = (
  price: number,
  cost: number | null,
): number | null =>
  cost === null || !(price > 0) ? null : round2(((price - cost) / price) * 100);
