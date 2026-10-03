import { z } from 'zod';
import { Currency } from '../../shared/enums/currency.enum';
import { CashDirection } from '../cash-direction.enum';

export const cashFields = {
  id: z.coerce.number().int().positive(),
  accountName: z.string().trim().min(1).max(100),
  categoryName: z.string().trim().min(1).max(100),
  currency: z.enum(Currency),
  direction: z.enum(CashDirection),
  sortOrder: z.number().int().min(0).max(9999),
  isActive: z.boolean(),
  money: z.number().positive().max(999_999_999_999.99),
  date: z.iso.date(),
  clientRef: z.string().trim().min(1).max(64),
  note: z.string().trim().max(500),
};
