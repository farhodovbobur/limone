import { useQuery } from '@tanstack/react-query';
import {
  brandsApi,
  categoriesApi,
  colorsApi,
  sizesApi,
  type Brand,
  type Category,
  type Color,
  type ReferenceRow,
  type Size,
} from './referenceApi';

function useRows<T extends ReferenceRow>(
  key: string,
  api: { list: (includeInactive: boolean) => Promise<T[]> },
  withRetired: boolean,
) {
  return useQuery({
    queryKey: ['reference', key, withRetired],
    queryFn: () => api.list(withRetired),
  });
}

export const useCategories = (withRetired = false) => useRows<Category>('categories', categoriesApi, withRetired);
export const useBrands = (withRetired = false) => useRows<Brand>('brands', brandsApi, withRetired);
export const useSizes = (withRetired = false) => useRows<Size>('sizes', sizesApi, withRetired);
export const useColors = (withRetired = false) => useRows<Color>('colors', colorsApi, withRetired);
