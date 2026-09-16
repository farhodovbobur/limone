import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import {
  formTranslations,
  searchableNames,
  wireTranslations,
} from '../../../shared/i18n/locale';
import { categoriesApi, type Category } from '../api/referenceApi';
import { ReferenceCrudPage } from '../components/ReferenceCrudPage';
import type { ReferenceConfig } from '../components/referenceConfig';
import { ExtraFields } from '../components/ExtraFields';
import {
  categoryFormSchema,
  LATIN_NAME,
  type CategoryFormValues,
} from '../schemas/reference-form.schema';

const config: ReferenceConfig<Category, CategoryFormValues> = {
  key: 'categories',
  api: categoriesApi,
  schema: categoryFormSchema,
  messages: LATIN_NAME,
  nameMaxLength: catalogFields.categoryName.maxLength ?? undefined,
  defaults: (row) => ({
    name: row?.name ?? '',
    translations: formTranslations(row?.translations),
    isActive: row?.isActive ?? true,
  }),
  toPayload: (v) => ({
    name: v.name,
    translations: wireTranslations(v.translations),
    isActive: v.isActive,
  }),
  fields: (control) => <ExtraFields control={control} />,
  searchText: (row) => searchableNames(row.translations),
};

export function CategoriesPage() {
  return <ReferenceCrudPage config={config} />;
}
