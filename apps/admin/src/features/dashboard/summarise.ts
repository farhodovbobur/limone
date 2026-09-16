import { round2 } from '@contract/shared/money';
import { Currency } from '@contract/shared/enums/currency.enum';
import type { PriceListRow } from '../prices/api/pricesApi';
import type { Balance } from '../warehouse/api/warehouseApi';

const LOWEST = 10;

export interface WarehouseSummary {
  pieces: number;
  stocked: number;
  valueUzs: number;
  unvalued: number;
  lowest: Balance[];
}

export function summarise(
  balances: Balance[],
  prices: PriceListRow[],
  withPrices: boolean,
): WarehouseSummary {
  const costs = new Map<number, number | null>();
  for (const row of prices) {
    if (!row.price) continue;
    const cost = Number(row.price.cost);
    const rate = row.price.rate === null ? null : Number(row.price.rate);
    costs.set(
      row.variant.id,
      row.price.currency === Currency.USD
        ? rate === null
          ? null
          : cost * rate
        : cost,
    );
  }

  let pieces = 0;
  let stocked = 0;
  let valueUzs = 0;
  let unvalued = 0;

  for (const row of balances) {
    pieces += row.qty;
    if (row.qty > 0) stocked += 1;
    const cost = withPrices ? costs.get(row.variantId) : undefined;
    if (cost == null) {
      if (row.qty > 0) unvalued += 1;
      continue;
    }
    valueUzs += row.qty * cost;
  }

  return {
    pieces,
    stocked,
    valueUzs: round2(valueUzs),
    unvalued,
    lowest: [...balances].sort((a, b) => a.qty - b.qty).slice(0, LOWEST),
  };
}
