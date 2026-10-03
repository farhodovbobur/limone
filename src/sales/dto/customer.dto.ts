import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { salesFields } from './sales-fields.schema';

export const createCustomerSchema = z.object({
  name: salesFields.customerName,
  phone: salesFields.phone.nullish(),
  note: salesFields.note.nullish(),
  isActive: salesFields.isActive.optional(),
})
  .strict();

export const updateCustomerSchema = createCustomerSchema
  .partial()
  .strict();

export class CreateCustomerDto extends createZodDto(createCustomerSchema) {}
export class UpdateCustomerDto extends createZodDto(updateCustomerSchema) {}
