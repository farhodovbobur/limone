import { z } from 'zod';
import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { blank } from '../../../shared/zod';

const localeName = blank(z.string().trim().max(100));

const translations = z.object({
  uz: localeName,
  ru: localeName,
  en: localeName,
});

const isActive = catalogFields.isActive;

export const categoryFormSchema = z.object({
  name: catalogFields.categoryName,
  translations,
  isActive,
});

export const brandFormSchema = z.object({
  name: catalogFields.brandName,
  logo: blank(catalogFields.logo),
  isActive,
});

export const sizeFormSchema = z.object({
  name: catalogFields.sizeName,
  translations,
  sortOrder: catalogFields.sortOrder,
  isActive,
});

export const colorFormSchema = z.object({
  name: catalogFields.colorName,
  translations,
  hex: blank(catalogFields.hex),
  isActive,
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
export type BrandFormValues = z.infer<typeof brandFormSchema>;
export type SizeFormValues = z.infer<typeof sizeFormSchema>;
export type ColorFormValues = z.infer<typeof colorFormSchema>;

export const LATIN_NAME = { name: { invalid_format: 'form.vLatin' } };
export const HEX_FORMAT = { hex: { invalid_format: 'form.vHex' } };
