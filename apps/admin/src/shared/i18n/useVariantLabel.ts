import { useCallback } from 'react';
import { useDisplayName } from './useDisplayName';
import type { ProductVariant } from '../../features/catalog/api/productsApi';

export function useVariantLabel(): (variant: ProductVariant) => string {
  const label = useDisplayName();
  return useCallback(
    (variant: ProductVariant) => {
      const colors = [variant.color, variant.color2]
        .filter((c) => c != null)
        .map((c) => label(c))
        .join(' + ');
      return [
        variant.product ? label(variant.product) : '',
        variant.size ? label(variant.size) : '',
        colors,
      ]
        .filter((part) => part !== '')
        .join(' · ');
    },
    [label],
  );
}
