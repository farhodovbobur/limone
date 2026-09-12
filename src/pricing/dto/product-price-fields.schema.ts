import { z } from 'zod';

export const productPriceFields = {
  id: z.number().int().positive(),
  date: z.iso.date(),
  money: z.number().positive().max(999_999_999_999.99),
  note: z.string().trim().max(500),
};
