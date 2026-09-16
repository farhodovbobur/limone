import type { z } from 'zod';
import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { api } from '../../../shared/api/axios';

export type Translations = z.infer<typeof catalogFields.translations>;

export interface ReferenceRow {
  id: number;
  name: string;
  translations?: Translations | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category extends ReferenceRow {
  translations: Translations;
}

export interface Brand extends ReferenceRow {
  logo: string | null;
}

export interface Size extends ReferenceRow {
  translations: Translations;
  sortOrder: number;
}

export interface Color extends ReferenceRow {
  translations: Translations;
  hex: string | null;
}

export function referenceApi<T extends ReferenceRow>(endpoint: string) {
  return {
    list: (includeInactive: boolean) =>
      api
        .get<T[]>(endpoint, {
          params: includeInactive ? { includeInactive: true } : undefined,
        })
        .then((r) => r.data),

    create: (input: unknown) =>
      api.post<T>(endpoint, input).then((r) => r.data),

    update: (id: number, input: unknown) =>
      api.patch<T>(`${endpoint}/${id}`, input).then((r) => r.data),
  };
}

export const categoriesApi = referenceApi<Category>('/product-categories');
export const brandsApi = referenceApi<Brand>('/brands');
export const sizesApi = referenceApi<Size>('/sizes');
export const colorsApi = referenceApi<Color>('/colors');
