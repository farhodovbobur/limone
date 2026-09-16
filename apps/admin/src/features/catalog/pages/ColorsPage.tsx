import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { ColorPicker, Input, Space } from 'antd';
import type { Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  formTranslations,
  wireTranslations,
} from '../../../shared/i18n/locale';
import { Field } from '../../../shared/components/Field';
import { colorsApi, type Color } from '../api/referenceApi';
import { ReferenceCrudPage } from '../components/ReferenceCrudPage';
import type { ReferenceConfig } from '../components/referenceConfig';
import { ExtraFields } from '../components/ExtraFields';
import {
  colorFormSchema,
  HEX_FORMAT,
  LATIN_NAME,
  type ColorFormValues,
} from '../schemas/reference-form.schema';

function HexField({ control }: { control: Control<ColorFormValues> }) {
  const { t } = useTranslation();
  return (
    <Field control={control} name="hex" label={t('reference.hex')}>
      {(field) => (
        <Space.Compact className="w-full">
          <ColorPicker
            disabledAlpha
            value={field.value || '#FFFFFF'}
            onChangeComplete={(c) =>
              field.onChange(c.toHexString().toUpperCase())
            }
          />
          <Input
            value={field.value ?? ''}
            onChange={(e) => field.onChange(e.target.value)}
            onBlur={field.onBlur}
            placeholder="#A8B04A"
            maxLength={7}
            className="font-mono"
          />
        </Space.Compact>
      )}
    </Field>
  );
}

export function Swatch({ hex }: { hex: string | null }) {
  return (
    <span
      aria-hidden
      className="h-6 w-6 flex-none rounded-md border border-line"
      style={hex ? { background: hex } : undefined}
    />
  );
}

const config: ReferenceConfig<Color, ColorFormValues> = {
  key: 'colors',
  api: colorsApi,
  schema: colorFormSchema,
  messages: { ...LATIN_NAME, ...HEX_FORMAT },
  nameMaxLength: catalogFields.colorName.maxLength ?? undefined,
  defaults: (row) => ({
    name: row?.name ?? '',
    translations: formTranslations(row?.translations),
    hex: row?.hex ?? '',
    isActive: row?.isActive ?? true,
  }),
  toPayload: (v) => ({
    name: v.name,
    translations: wireTranslations(v.translations),
    hex: v.hex || null,
    isActive: v.isActive,
  }),
  nameMedia: (row) => <Swatch hex={row.hex} />,
  columns: (t) => [
    {
      title: t('reference.hex'),
      dataIndex: 'hex',
      card: 'meta',
      render: (v: string | null) => (
        <span className="font-mono text-[13px] text-ink-secondary">
          {v ?? '—'}
        </span>
      ),
    },
  ],
  fields: (control) => (
    <>
      <ExtraFields control={control} />
      <HexField control={control} />
    </>
  ),
  searchText: (row) => row.hex ?? '',
};

export function ColorsPage() {
  return <ReferenceCrudPage config={config} />;
}
