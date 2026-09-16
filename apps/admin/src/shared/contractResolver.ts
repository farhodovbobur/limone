import { zodResolver } from '@hookform/resolvers/zod';
import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import type { z } from 'zod';

const MESSAGE_FOR: Record<string, string> = {
  invalid_type: 'form.vRequired',
  too_small: 'form.vRequired',
  too_big: 'form.vTooLong',
  invalid_format: 'form.vFormat',
  invalid_value: 'form.vInvalid',
  not_multiple_of: 'form.vInvalid',
  unrecognized_keys: 'form.vInvalid',
};

const FALLBACK = 'form.vInvalid';

export type MessageOverrides = Record<
  string,
  Partial<Record<string, string>> | undefined
>;

const isFieldError = (value: unknown): value is { type?: string } =>
  typeof value === 'object' && value !== null && 'type' in value;

function translate(
  errors: Record<string, unknown>,
  overrides: MessageOverrides,
  path = '',
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(errors)) {
    const here = path ? `${path}.${key}` : key;
    if (isFieldError(value)) {
      const code = value.type ?? '';
      out[key] = {
        ...value,
        message: overrides[here]?.[code] ?? MESSAGE_FOR[code] ?? FALLBACK,
      };
    } else if (value && typeof value === 'object') {
      out[key] = translate(value as Record<string, unknown>, overrides, here);
    }
  }
  return out;
}

export function contractResolver<T extends FieldValues>(
  schema: z.ZodType,
  overrides: MessageOverrides = {},
): Resolver<T> {
  const base = zodResolver(schema as never) as Resolver<T>;
  return async (values, context, options) => {
    const result = await base(values, context, options);
    const errors = result.errors as Record<string, unknown> | undefined;
    if (!errors || Object.keys(errors).length === 0) {
      return result;
    }
    return {
      values: {},
      errors: translate(errors, overrides) as FieldErrors<T>,
    };
  };
}
