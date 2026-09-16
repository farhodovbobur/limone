import { ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: string }).code === '23505';

export const violatedTable = (error: unknown): string | undefined =>
  error instanceof QueryFailedError
    ? (error.driverError as { table?: string }).table
    : undefined;

export function rethrowAsConflict(error: unknown, message: string): never {
  if (isUniqueViolation(error)) {
    throw new ConflictException(message);
  }
  throw error;
}
