import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { cashFields } from './cash-fields.schema';

export const createCashAccountSchema = z.object({
  name: cashFields.accountName,
  currency: cashFields.currency,
  sortOrder: cashFields.sortOrder.optional(),
  isActive: cashFields.isActive.optional(),
})
  .strict();

export const updateCashAccountSchema = createCashAccountSchema
  .omit({ currency: true })
  .partial()
  .strict();

export class CreateCashAccountDto extends createZodDto(createCashAccountSchema) {}
export class UpdateCashAccountDto extends createZodDto(updateCashAccountSchema) {}
