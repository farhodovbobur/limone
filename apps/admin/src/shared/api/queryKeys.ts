import type { ProductFilter } from '../../features/catalog/api/productsApi';

interface BalanceFilter {
  productId?: number;
  variantId?: number;
  inStock?: boolean;
  limit?: number;
  offset?: number;
}

interface MovementFilter {
  variantId?: number;
  limit?: number;
  offset?: number;
}

export const qk = {
  products: (filter: ProductFilter = {}) => ['products', filter] as const,
  product: (id: number) => ['product', id] as const,

  variants: (productId?: number, includeInactive = true) =>
    ['variants', { productId, includeInactive }] as const,

  prices: (date: string, productId?: number) =>
    ['prices', { date, productId }] as const,
  priceHistory: (variantId: number) => ['price-history', variantId] as const,

  balances: (filter: BalanceFilter = {}) => ['balances', filter] as const,
  balance: (variantId: number) => ['balances', 'of', variantId] as const,
  movements: (filter: MovementFilter = {}) => ['movements', filter] as const,
};
