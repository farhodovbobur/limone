import { Currency } from '@contract/shared/enums/currency.enum';
import { api } from '../../../shared/api/axios';
import type { ProductVariant } from '../../catalog/api/productsApi';

export { Currency };

export interface ProductPrice {
  id: number;
  variantId: number;
  date: string;
  currency: Currency;
  rate: string | null;
  cost: string;
  price: string;
  markupFixed: string | null;
  markupPercent: string | null;
  note: string | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface PriceListRow {
  variant: ProductVariant;
  price: ProductPrice | null;
}

export interface CreatePriceInput {
  variantId: number;
  currency: Currency;
  date: string;
  cost: number;
  price: number;
  note?: string | null;
}

export const pricesApi = {
  list: (date: string, productId?: number) =>
    api
      .get<PriceListRow[]>('/product-prices', {
        params: productId === undefined ? { date } : { date, productId },
      })
      .then((r) => r.data),
  history: (variantId: number) =>
    api
      .get<ProductPrice[]>(`/product-prices/variant/${variantId}`)
      .then((r) => r.data),
  create: (input: CreatePriceInput) =>
    api.post<ProductPrice>('/product-prices', input).then((r) => r.data),
};
