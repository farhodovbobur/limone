import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import type { Control, FieldValues } from 'react-hook-form';
import type { z } from 'zod';
import type { ResponsiveColumn } from '../../../shared/components/ResponsiveTable';
import type { MessageOverrides } from '../../../shared/contractResolver';
import type { ReferenceRow, referenceApi } from '../api/referenceApi';

export type ReferenceFormBase = {
  name: string;
  isActive: boolean;
};

export interface ReferenceConfig<
  TRow extends ReferenceRow,
  TForm extends ReferenceFormBase & FieldValues,
> {
  key: string;
  api: ReturnType<typeof referenceApi<TRow>>;
  schema: z.ZodType;
  messages?: MessageOverrides;
  nameMaxLength: number | undefined;
  defaults: (row?: TRow) => TForm;
  toPayload: (values: TForm) => Record<string, unknown>;
  columns?: (t: TFunction) => ResponsiveColumn<TRow>[];
  fields?: (control: Control<TForm>) => ReactNode;
  nameMedia?: (row: TRow) => ReactNode;
  searchText?: (row: TRow) => string;
}
