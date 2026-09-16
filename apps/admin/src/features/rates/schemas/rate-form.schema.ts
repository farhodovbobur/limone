import { z } from 'zod';
import { exchangeRateFields } from '@contract/exchange-rates/dto/exchange-rate-fields.schema';

export const rateFormSchema = z.object({
  date: exchangeRateFields.date,
  rate: exchangeRateFields.rate,
});

export type RateFormValues = Omit<z.infer<typeof rateFormSchema>, 'rate'> & {
  rate: number | null;
};
