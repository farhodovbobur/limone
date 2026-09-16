import { Form, Input } from 'antd';
import type { ReactNode } from 'react';
import {
  Controller,
  type Control,
  type ControllerRenderProps,
  type FieldPath,
  type FieldPathValue,
  type FieldValues,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Req } from './Req';

export function Field<T extends FieldValues, N extends FieldPath<T>>({
  control,
  name,
  label,
  hint,
  required,
  className,
  children,
}: {
  control: Control<T>;
  name: N;
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: (field: ControllerRenderProps<T, N>) => ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Form.Item
          className={className}
          label={
            <>
              {label}
              {required && <Req />}
            </>
          }
          validateStatus={fieldState.error ? 'error' : undefined}
          help={
            fieldState.error?.message
              ? t(fieldState.error.message)
              : (hint ?? undefined)
          }
        >
          {children(field)}
        </Form.Item>
      )}
    />
  );
}

export type TextPath<T extends FieldValues> = {
  [K in FieldPath<T>]: FieldPathValue<T, K> extends string | null | undefined
    ? K
    : never;
}[FieldPath<T>];

export function TextField<T extends FieldValues, N extends TextPath<T>>({
  control,
  name,
  label,
  hint,
  placeholder,
  required,
  maxLength,
  className,
  mono,
}: {
  control: Control<T>;
  name: N;
  label: ReactNode;
  hint?: ReactNode;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  className?: string;
  mono?: boolean;
}) {
  return (
    <Field<T, N>
      control={control}
      name={name}
      label={label}
      hint={hint}
      required={required}
      className={className}
    >
      {(field) => (
        <Input
          {...field}
          value={field.value ?? ''}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-required={required || undefined}
          className={mono ? 'font-mono' : undefined}
        />
      )}
    </Field>
  );
}
