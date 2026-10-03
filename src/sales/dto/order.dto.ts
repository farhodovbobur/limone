import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { salesFields } from './sales-fields.schema';

const orderLineSchema = z.object({
  variantId: salesFields.id,
  qty: salesFields.qty,
  discount: salesFields.discount.optional(),
})
  .strict();

const paymentSchema = z.object({
  accountId: salesFields.id,
  amount: salesFields.money,
})
  .strict();

export const createOrderSchema = z.object({
  date: salesFields.date,
  channel: salesFields.channel.optional(),
  customerId: salesFields.id.nullish(),
  categoryId: salesFields.id,
  lines: z.array(orderLineSchema).min(1).max(200),
  payments: z.array(paymentSchema).min(1).max(5),
  clientRef: salesFields.clientRef.nullish(),
  note: salesFields.note.nullish(),
})
  .strict();

export const orderQuerySchema = z.object({
  customerId: salesFields.id.optional(),
  from: salesFields.date.optional(),
  to: salesFields.date.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).max(1_000_000).optional(),
})
  .strict();

export class CreateOrderDto extends createZodDto(createOrderSchema) {}
export class OrderQueryDto extends createZodDto(orderQuerySchema) {}
