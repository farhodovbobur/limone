import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { userFields } from './user-fields.schema';

export const resetPasswordSchema = z.object({
  newPassword: userFields.password,
})
.strict();

export class ResetPasswordDto extends createZodDto(resetPasswordSchema) {}
