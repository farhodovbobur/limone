import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { cashFields } from './cash-fields.schema';

export const createCashCategorySchema = z.object({
  name: cashFields.categoryName,
  direction: cashFields.direction,
  isActive: cashFields.isActive.optional(),
})
  .strict();

export const updateCashCategorySchema = createCashCategorySchema
  .omit({ direction: true })
  .partial()
  .strict();

export class CreateCashCategoryDto extends createZodDto(createCashCategorySchema) {}
export class UpdateCashCategoryDto extends createZodDto(updateCashCategorySchema) {}
