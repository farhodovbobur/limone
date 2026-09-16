import type { Currency } from '@contract/shared/enums/currency.enum';
import { api } from '../../../shared/api/axios';
import type {
  Brand,
  Category,
  Color,
  Size,
  Translations,
} from './referenceApi';

export interface Product {
  id: number;
  name: string;
  translations: Translations;
  code: string | null;
  categoryId: number | null;
  brandId: number | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category?: Category | null;
  brand?: Brand | null;
  variantCount?: number;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sizeId: number;
  colorId: number;
  color2Id: number | null;
  sku: string;
  isActive: boolean;
  product?: Product;
  size?: Size;
  color?: Color;
  color2?: Color | null;
}

export interface ColorPair {
  colorId: number;
  color2Id?: number | null;
}

export interface CreateVariantsResult {
  created: number;
  skipped: number;
  variants: ProductVariant[];
}

export interface ProvisionInput {
  product: {
    name: string;
    code: string | null;
    categoryId: number | null;
    brandId: number | null;
    notes: string | null;
    translations: Record<string, string>;
    isActive: boolean;
  };
  groups: { colorId: number; color2Id: number | null; sizeIds: number[] }[];
  prices?: {
    currency: Currency;
    date: string;
    rows: {
      sizeId: number;
      colorId: number;
      color2Id: number | null;
      cost: number;
      price: number;
    }[];
  };
}

export interface ProvisionResult {
  product: Product;
  variants: ProductVariant[];
  priced: number;
}

export interface ProductFilter {
  includeInactive?: boolean;
  categoryId?: number;
  brandId?: number;
}

const cleaned = (params: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== false),
  );

export const productsApi = {
  list: (filter: ProductFilter = {}) =>
    api.get<Product[]>('/products', { params: cleaned({ ...filter }) })
      .then((r) => r.data),

  get: (id: number) =>
    api.get<Product>(`/products/${id}`)
      .then((r) => r.data),

  create: (input: unknown) =>
    api.post<Product>('/products', input)
      .then((r) => r.data),

  update: (id: number, input: unknown) =>
    api.patch<Product>(`/products/${id}`, input)
      .then((r) => r.data),

  createWithVariants: (input: ProvisionInput) =>
    api.post<ProvisionResult>('/products/variants', input)
      .then((r) => r.data),
};

export const variantsApi = {
  list: (productId?: number, includeInactive = true) =>
    api.get<ProductVariant[]>('/product-variants', {
        params: cleaned({ productId, includeInactive }),
      })
      .then((r) => r.data),

  byCode: (code: string) =>
    api
      .get<ProductVariant>('/product-variants/by-code', { params: { code } })
      .then((r) => r.data),

  create: (input: {
    productId: number;
    sizeIds: number[];
    colors: ColorPair[];
  }) =>
    api
      .post<CreateVariantsResult>('/product-variants', input)
      .then((r) => r.data),

  update: (id: number, input: { sku?: string; isActive?: boolean }) =>
    api
      .patch<ProductVariant>(`/product-variants/${id}`, input)
      .then((r) => r.data),
};
