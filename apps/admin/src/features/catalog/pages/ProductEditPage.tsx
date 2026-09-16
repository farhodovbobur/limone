import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Form, Input, Select, Switch } from 'antd';
import { AxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { qk } from '../../../shared/api/queryKeys';
import { canWrite } from '../../../shared/access';
import {
  DataCard,
  ErrorState,
  PageHeader,
} from '../../../shared/components/DataStates';
import { Field, TextField } from '../../../shared/components/Field';
import { contractResolver } from '../../../shared/contractResolver';
import {
  useDisplayName,
  type Named,
} from '../../../shared/i18n/useDisplayName';
import {
  formTranslations,
  wireTranslations,
} from '../../../shared/i18n/locale';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import {
  useBrands,
  useCategories,
  useColors,
  useSizes,
} from '../api/useReference';
import { productsApi, variantsApi, type Product } from '../api/productsApi';
import { ExtraFields } from '../components/ExtraFields';
import { VariantGroups } from '../components/VariantGroups';

import {
  blankGroup,
  draftVariants,
  halfFilledGroups,
  type VariantGroup,
} from '../newProduct';
import {
  PRODUCT_MESSAGES,
  productFormSchema,
  type ProductFormValues,
} from '../schemas/product-form.schema';

const emptyGroups = (): VariantGroup[] => [blankGroup('g1')];

const blankProduct = (): ProductFormValues => ({
  name: '',
  code: '',
  categoryId: null,
  brandId: null,
  notes: '',
  translations: formTranslations(),
  isActive: true,
});

const toForm = (p: Product): ProductFormValues => ({
  name: p.name,
  code: p.code ?? '',
  categoryId: p.categoryId,
  brandId: p.brandId,
  notes: p.notes ?? '',
  translations: formTranslations(p.translations),
  isActive: p.isActive,
});

const toPayload = (v: ProductFormValues) => ({
  name: v.name,
  code: v.code || null,
  categoryId: v.categoryId,
  brandId: v.brandId,
  notes: v.notes || null,
  translations: wireTranslations(v.translations),
  isActive: v.isActive,
});

export function ProductEditPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const params = useParams();
  const label = useDisplayName();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('catalog', role);

  const productId = Number(params.id);

  const [groups, setGroups] = useState<VariantGroup[]>(emptyGroups);
  const [result, setResult] = useState<{
    created: number;
    skipped: number;
  } | null>(null);

  const product = useQuery({
    queryKey: qk.product(productId),
    queryFn: () => productsApi.get(productId),
  });

  const variants = useQuery({
    queryKey: qk.variants(productId),
    queryFn: () => variantsApi.list(productId),
  });

  const categories = useCategories(true);
  const brands = useBrands(true);
  const sizes = useSizes();
  const colors = useColors();

  const { control, handleSubmit, reset } = useForm<ProductFormValues>({
    resolver: contractResolver<ProductFormValues>(
      productFormSchema,
      PRODUCT_MESSAGES,
    ),
    defaultValues: blankProduct(),
  });

  useEffect(() => {
    if (product.data) reset(toForm(product.data));
  }, [product.data, reset]);

  const generate = useMutation({
    mutationFn: async () => {
      let created = 0;
      let skipped = 0;
      setResult(null);
      for (const group of groups) {
        if (group.colorId === null || group.sizeIds.length === 0) continue;
        const res = await variantsApi.create({
          productId,
          sizeIds: group.sizeIds,
          colors: [{ colorId: group.colorId, color2Id: group.color2Id }],
        });
        created += res.created;
        skipped += res.skipped;
        setResult({ created, skipped });
        setGroups((current) => current.filter((g) => g.key !== group.key));
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: qk.variants(productId) }),
    onSuccess: () => setGroups(emptyGroups()),
    onError: () => {
      message.error(t('data.errBody'));
    },
  });

  const save = useMutation({
    mutationFn: (v: ProductFormValues) =>
      productsApi.update(productId, toPayload(v)),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: qk.product(saved.id) });
      message.success(t('products.saved', { name: label(saved) }));
    },
    onError: (err) => {
      const taken = err instanceof AxiosError && err.response?.status === 409;
      message.error(t(taken ? 'products.taken' : 'data.errBody'));
    },
  });

  const options = <T extends Named & { id: number; isActive: boolean }>(
    rows: T[] | undefined,
    saved: number | null | undefined,
  ) =>
    (rows ?? [])
      .filter((r) => r.isActive || r.id === saved)
      .map((r) => ({ value: r.id, label: label(r) }));

  if (product.isError) {
    return (
      <div>
        <Breadcrumbs className="mb-3" />
        <DataCard>
          <ErrorState onRetry={() => void product.refetch()} />
        </DataCard>
      </div>
    );
  }

  const wouldCreate = draftVariants(groups).length;
  const canGenerate =
    wouldCreate > 0 && halfFilledGroups(groups).length === 0 && mayWrite;

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader
        title={product.data ? label(product.data) : t('nav.products')}
      />

      <div className="flex flex-col gap-5">
        <DataCard>
          <Form
            layout="vertical"
            requiredMark={false}
            className="p-5"
            onSubmitCapture={(e) => {
              e.preventDefault();
              void handleSubmit((v) => save.mutate(v))();
            }}
          >
            <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2 lg:grid-cols-5">
              <TextField
                control={control}
                name="name"
                label={t('products.name')}
                required
                maxLength={catalogFields.productName.maxLength ?? undefined}
                className="lg:col-span-2"
              />
              <TextField
                control={control}
                name="code"
                label={t('products.code')}
                maxLength={catalogFields.productCode.maxLength ?? undefined}
                mono
              />
              <Field
                control={control}
                name="categoryId"
                label={t('products.category')}
              >
                {(field) => (
                  <Select
                    {...field}
                    value={field.value ?? undefined}
                    onChange={(v: number | undefined) =>
                      field.onChange(v ?? null)
                    }
                    allowClear
                    placeholder={t('products.pickCategory')}
                    loading={categories.isPending}
                    options={options(categories.data, product.data?.categoryId)}
                  />
                )}
              </Field>
              <Field
                control={control}
                name="brandId"
                label={t('products.brand')}
              >
                {(field) => (
                  <Select
                    {...field}
                    value={field.value ?? undefined}
                    onChange={(v: number | undefined) =>
                      field.onChange(v ?? null)
                    }
                    allowClear
                    placeholder={t('products.pickBrand')}
                    loading={brands.isPending}
                    options={options(brands.data, product.data?.brandId)}
                  />
                )}
              </Field>
            </div>

            <ExtraFields control={control} label={t('products.extras')}>
              <Field control={control} name="notes" label={t('products.notes')}>
                {(field) => (
                  <Input.TextArea
                    {...field}
                    value={field.value ?? ''}
                    rows={2}
                    maxLength={2000}
                    showCount
                  />
                )}
              </Field>
            </ExtraFields>

            <Field
              control={control}
              name="isActive"
              label={t('reference.status')}
            >
              {(field) => (
                <div className="flex items-center gap-3">
                  <Switch checked={field.value} onChange={field.onChange} />
                  <span className="text-[13px] text-ink-secondary">
                    {t('products.activeHint')}
                  </span>
                </div>
              )}
            </Field>

            {mayWrite && (
              <div className="mt-6 flex justify-end gap-2.5">
                <Button onClick={() => void navigate(`/products/${productId}`)}>
                  {t('form.cancel')}
                </Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={save.isPending}
                >
                  {t('form.save')}
                </Button>
              </div>
            )}
          </Form>
        </DataCard>

        <DataCard>
          <div className="border-b border-line px-5 py-4">
            <h3 className="m-0 text-base font-medium">
              {t('products.variantsTitle')}
            </h3>
          </div>

          <div className="flex flex-col gap-4 p-5">
            <VariantGroups
              existing={{
                productId,
                variants: variants.data ?? [],
                loading: variants.isPending,
                mayWrite,
              }}
              draft={
                mayWrite
                  ? {
                      groups,
                      onChange: setGroups,
                      sizes: sizes.data ?? [],
                      colors: colors.data ?? [],
                    }
                  : undefined
              }
            />

            {result && (
              <output className="rounded-xl border border-olive-200 bg-olive-50 px-4 py-3 text-[13px] text-olive-800">
                {t('products.generated', {
                  created: result.created,
                  skipped: result.skipped,
                })}
              </output>
            )}

            {mayWrite && (
              <div className="flex justify-end">
                <Button
                  type="primary"
                  data-action="generate"
                  icon={<Icons.plus size={16} />}
                  disabled={!canGenerate}
                  loading={generate.isPending}
                  onClick={() => generate.mutate()}
                >
                  {t('newProduct.create', { count: wouldCreate })}
                </Button>
              </div>
            )}
          </div>
        </DataCard>
      </div>
    </div>
  );
}
