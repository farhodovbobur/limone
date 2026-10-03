import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { salesFields } from './sales-fields.schema';

const returnLineSchema = z.object({
  orderItemId: salesFields.id,
  qty: salesFields.qty,
})
  .strict();

const refundSchema = z.object({
  accountId: salesFields.id,
  amount: salesFields.money,
})
  .strict();

export const createOrderReturnSchema = z.object({
  date: salesFields.date,
  categoryId: salesFields.id,
  lines: z.array(returnLineSchema).min(1).max(200),
  refunds: z.array(refundSchema).min(1).max(5),
  clientRef: salesFields.clientRef.nullish(),
  note: salesFields.note.nullish(),
})
  .strict();

export class CreateOrderReturnDto extends createZodDto(createOrderReturnSchema) {}
