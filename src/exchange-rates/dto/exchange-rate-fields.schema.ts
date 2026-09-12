import { z } from 'zod';

export const exchangeRateFields = {
  date: z.iso.date(),
  rate: z.number().positive().max(1_000_000),
};
