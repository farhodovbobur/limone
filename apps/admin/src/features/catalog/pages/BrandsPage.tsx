import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import type { Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { TextField } from '../../../shared/components/Field';
import { brandsApi, type Brand } from '../api/referenceApi';
import { ReferenceCrudPage } from '../components/ReferenceCrudPage';
import type { ReferenceConfig } from '../components/referenceConfig';
import {
  brandFormSchema,
  LATIN_NAME,
  type BrandFormValues,
} from '../schemas/reference-form.schema';

function LogoField({ control }: { control: Control<BrandFormValues> }) {
  const { t } = useTranslation();
  return (
    <TextField
      control={control}
      name="logo"
      label={t('reference.logo')}
      hint={t('reference.logoHint')}
      placeholder="https://…"
      maxLength={catalogFields.logo.maxLength ?? undefined}
    />
  );
}

const config: ReferenceConfig<Brand, BrandFormValues> = {
  key: 'brands',
  api: brandsApi,
  schema: brandFormSchema,
  messages: LATIN_NAME,
  nameMaxLength: catalogFields.brandName.maxLength ?? undefined,
  defaults: (row) => ({
    name: row?.name ?? '',
    logo: row?.logo ?? '',
    isActive: row?.isActive ?? true,
  }),
  toPayload: (v) => ({
    name: v.name,
    logo: v.logo || null,
    isActive: v.isActive,
  }),
  nameMedia: (row) =>
    row.logo ? (
      <img
        src={row.logo}
        alt=""
        className="h-7 w-7 flex-none rounded-md border border-line object-contain"
      />
    ) : null,
  fields: (control) => <LogoField control={control} />,
};

export function BrandsPage() {
  return <ReferenceCrudPage config={config} />;
}
