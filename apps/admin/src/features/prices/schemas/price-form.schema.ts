import { productPriceFields } from '@contract/pricing/dto/product-price-fields.schema';
import { Currency } from '@contract/shared/enums/currency.enum';
import { z } from 'zod';
import { blank } from '../../../shared/zod';

export const priceFormSchema = z.object({
  variantId: productPriceFields.id,
  date: productPriceFields.date,
  currency: z.enum([Currency.UZS, Currency.USD]),
  cost: productPriceFields.money,
  price: productPriceFields.money,
  note: blank(productPriceFields.note),
});

export type PriceFormValues = Omit<
  z.infer<typeof priceFormSchema>,
  'variantId' | 'cost' | 'price'
> & {
  variantId: number | null;
  cost: number | null;
  price: number | null;
};
