import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { cashFields } from './cash-fields.schema';

export const createCashEntrySchema = z.object({
  accountId: cashFields.id,
  categoryId: cashFields.id,
  date: cashFields.date,
  direction: cashFields.direction,
  amount: cashFields.money,
  clientRef: cashFields.clientRef.nullish(),
  note: cashFields.note.nullish(),
})
  .strict();

export const createCashTransferSchema = z.object({
  fromAccountId: cashFields.id,
  toAccountId: cashFields.id,
  date: cashFields.date,
  amount: cashFields.money,
  clientRef: cashFields.clientRef.nullish(),
  note: cashFields.note.nullish(),
})
  .strict();

export const reverseCashEntrySchema = z.object({
  date: cashFields.date,
  note: cashFields.note.nullish(),
})
  .strict();

export class CreateCashEntryDto extends createZodDto(createCashEntrySchema) {}
export class CreateCashTransferDto extends createZodDto(createCashTransferSchema) {}
export class ReverseCashEntryDto extends createZodDto(reverseCashEntrySchema) {}
