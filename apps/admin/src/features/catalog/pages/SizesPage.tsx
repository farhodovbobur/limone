import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { InputNumber } from 'antd';
import type { Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  formTranslations,
  wireTranslations,
} from '../../../shared/i18n/locale';
import { Field } from '../../../shared/components/Field';
import {
  blockNonDigits,
  groupThousands,
  parseGrouped,
} from '../../../shared/numberInput';
import { sizesApi, type Size } from '../api/referenceApi';
import { ReferenceCrudPage } from '../components/ReferenceCrudPage';
import type { ReferenceConfig } from '../components/referenceConfig';
import { ExtraFields } from '../components/ExtraFields';
import {
  LATIN_NAME,
  sizeFormSchema,
  type SizeFormValues,
} from '../schemas/reference-form.schema';

function SortOrderField({ control }: { control: Control<SizeFormValues> }) {
  const { t } = useTranslation();
  return (
    <Field
      control={control}
      name="sortOrder"
      label={t('reference.sortOrder')}
      hint={t('reference.sortOrderHint')}
    >
      {(field) => (
        <InputNumber
          onKeyDown={blockNonDigits}
          formatter={groupThousands}
          parser={parseGrouped}
          {...field}
          className="w-full"
          min={0}
          max={9999}
          step={10}
        />
      )}
    </Field>
  );
}

const config: ReferenceConfig<Size, SizeFormValues> = {
  key: 'sizes',
  api: sizesApi,
  schema: sizeFormSchema,
  messages: LATIN_NAME,
  nameMaxLength: catalogFields.sizeName.maxLength ?? undefined,
  defaults: (row) => ({
    name: row?.name ?? '',
    translations: formTranslations(row?.translations),
    sortOrder: row?.sortOrder ?? 0,
    isActive: row?.isActive ?? true,
  }),
  toPayload: (v) => ({
    name: v.name,
    translations: wireTranslations(v.translations),
    sortOrder: v.sortOrder,
    isActive: v.isActive,
  }),
  columns: (t) => [
    {
      title: t('reference.sortOrder'),
      dataIndex: 'sortOrder',
      card: 'meta',
      sorter: (a, b) => a.sortOrder - b.sortOrder,
      defaultSortOrder: 'ascend',
      render: (v: number) => (
        <span className="text-ink-secondary tabular-nums">{v}</span>
      ),
    },
  ],
  fields: (control) => (
    <>
      <ExtraFields control={control} />
      <SortOrderField control={control} />
    </>
  ),
};

export function SizesPage() {
  return <ReferenceCrudPage config={config} />;
}
