import { z } from 'zod';
import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { blank } from '../../../shared/zod';

export const productFormSchema = z.object({
  name: catalogFields.productName,
  code: blank(catalogFields.productCode),
  categoryId: catalogFields.id.nullable(),
  brandId: catalogFields.id.nullable(),
  notes: blank(catalogFields.notes),
  translations: z.object({
    uz: blank(z.string().trim().max(100)),
    ru: blank(z.string().trim().max(100)),
    en: blank(z.string().trim().max(100)),
  }),
  isActive: catalogFields.isActive,
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export const PRODUCT_MESSAGES = {
  name: { invalid_format: 'form.vLatin' },
  code: { invalid_format: 'form.vLatin' },
};
