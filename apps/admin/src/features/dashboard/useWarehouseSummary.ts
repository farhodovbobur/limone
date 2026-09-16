import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { pricesApi } from '../prices/api/pricesApi';
import { balancesApi } from '../warehouse/api/warehouseApi';
import { qk } from '../../shared/api/queryKeys';
import { wireToday } from '../../shared/dates';
import { summarise, type WarehouseSummary } from './summarise';

const PAGE = 200;

export function useWarehouseSummary(enabled: boolean, withPrices: boolean) {
  const today = wireToday();

  const balances = useQuery({
    queryKey: qk.balances({ limit: PAGE }),
    queryFn: () => balancesApi.list({ limit: PAGE }),
    enabled,
  });

  const prices = useQuery({
    queryKey: qk.prices(today),
    queryFn: () => pricesApi.list(today),
    enabled: enabled && withPrices,
  });

  const summary = useMemo<(WarehouseSummary & { truncated: boolean }) | null>(
    () =>
      balances.data
        ? {
            ...summarise(balances.data.rows, prices.data ?? [], withPrices),
            truncated: balances.data.total > balances.data.rows.length,
          }
        : null,
    [balances.data, prices.data, withPrices],
  );

  return {
    summary,
    isPending: balances.isPending || (withPrices && prices.isPending),
    isError: balances.isError,
    refetch: () => {
      void balances.refetch();
      if (withPrices) void prices.refetch();
    },
  };
}
