import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { exchangeRateFields } from './exchange-rate-fields.schema';

export { exchangeRateFields };

export const createExchangeRateSchema = z.object({
  date: exchangeRateFields.date,
  rate: exchangeRateFields.rate,
})
  .strict();

export const updateExchangeRateSchema = z.object({
  rate: exchangeRateFields.rate,
})
  .strict();

export class CreateExchangeRateDto extends createZodDto(createExchangeRateSchema) {}
export class UpdateExchangeRateDto extends createZodDto(updateExchangeRateSchema) {}
