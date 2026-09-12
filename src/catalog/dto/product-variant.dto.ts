import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { catalogFields } from './catalog-fields.schema';

const colorPair = z.object({
  colorId: catalogFields.id,
  color2Id: catalogFields.id.nullish(),
})
  .strict();

export const createProductVariantsSchema = z.object({
  productId: catalogFields.id,
  sizeIds: z.array(catalogFields.id).min(1).max(50),
  colors: z.array(colorPair).min(1).max(50),
})
  .strict();

export const updateProductVariantSchema = z.object({
  sku: catalogFields.sku,
  isActive: catalogFields.isActive,
})
  .partial()
  .strict();

export class CreateProductVariantsDto extends createZodDto(createProductVariantsSchema) {}
export class UpdateProductVariantDto extends createZodDto(updateProductVariantSchema) {}
