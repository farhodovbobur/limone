import { useQuery } from '@tanstack/react-query';
import { qk } from '../../shared/api/queryKeys';
import { movementsApi } from '../warehouse/api/warehouseApi';

const RECENT = 10;

export function useRecentMovements(enabled: boolean) {
  const query = useQuery({
    queryKey: qk.movements({ limit: RECENT }),
    queryFn: () => movementsApi.history({ limit: RECENT }),
    enabled,
  });
  return {
    rows: query.data?.rows ?? [],
    isPending: enabled && query.isPending,
  };
}
