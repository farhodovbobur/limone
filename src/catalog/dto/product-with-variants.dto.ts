import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { productPriceFields } from '../../pricing/dto/product-price-fields.schema';
import { Currency } from '../../shared/enums/currency.enum';
import { catalogFields } from './catalog-fields.schema';
import { createProductSchema } from './product.dto';

const group = z.object({
  colorId: catalogFields.id,
  color2Id: catalogFields.id.nullish(),
  sizeIds: z.array(catalogFields.id).min(1).max(50),
})
  .strict();

const priceRow = z.object({
  sizeId: catalogFields.id,
  colorId: catalogFields.id,
  color2Id: catalogFields.id.nullish(),
  cost: productPriceFields.money,
  price: productPriceFields.money,
})
  .strict();

export const createProductWithVariantsSchema = z.object({
  product: createProductSchema,
  groups: z.array(group).min(1).max(50),
  prices: z.object({
    currency: z.enum([Currency.UZS, Currency.USD]),
    date: productPriceFields.date,
    rows: z.array(priceRow).min(1).max(2500),
  })
    .strict()
    .optional(),
})
  .strict();

export class CreateProductWithVariantsDto extends createZodDto(createProductWithVariantsSchema) {}
