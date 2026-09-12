import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Currency } from '../../shared/enums/currency.enum';
import { productPriceFields } from './product-price-fields.schema';

export { productPriceFields };

export const createProductPriceSchema = z.object({
  variantId: productPriceFields.id,
  currency: z.enum([Currency.UZS, Currency.USD]),
  price: productPriceFields.money,
  date: productPriceFields.date,
  cost: productPriceFields.money,
  note: productPriceFields.note.nullish(),
})
  .strict();

export const priceQuerySchema = z.object({
  date: productPriceFields.date,
  productId: z.coerce.number().int().positive().optional(),
})
  .strict();

export class CreateProductPriceDto extends createZodDto(createProductPriceSchema) {}
export class PriceQueryDto extends createZodDto(priceQuerySchema) {}
