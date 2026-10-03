import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { cashFields } from './cash-fields.schema';

export const cashTransactionQuerySchema = z.object({
  accountId: cashFields.id.optional(),
  categoryId: cashFields.id.optional(),
  direction: cashFields.direction.optional(),
  from: cashFields.date.optional(),
  to: cashFields.date.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).max(1_000_000).optional(),
})
  .strict();

export const dailyCashReportQuerySchema = z.object({
  date: cashFields.date,
  accountId: cashFields.id.optional(),
})
  .strict();

export class CashTransactionQueryDto extends createZodDto(cashTransactionQuerySchema) {}
export class DailyCashReportQueryDto extends createZodDto(dailyCashReportQuerySchema) {}
