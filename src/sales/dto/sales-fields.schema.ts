import { z } from 'zod';
import { OrderChannel } from '../order.enums';

const E164 = /^\+[1-9]\d{6,14}$/;

export const salesFields = {
  id: z.coerce.number().int().positive(),
  customerName: z.string().trim().min(1).max(150),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s().-]/g, ''))
    .pipe(
      z
        .string()
        .regex(E164, 'Expected an international number with its country code, e.g. +998901234567'),
    ),
  note: z.string().trim().max(2000),
  isActive: z.boolean(),
  date: z.iso.date(),
  channel: z.enum(OrderChannel),
  qty: z.number().int().positive().max(1_000_000),
  money: z.number().positive().max(999_999_999_999.99),
  discount: z.number().min(0).max(999_999_999_999.99),
  clientRef: z.string().trim().min(1).max(64),
};
