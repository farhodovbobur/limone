import { z } from 'zod';

export const blank = <T extends z.ZodType>(rule: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), rule.optional());
