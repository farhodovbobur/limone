import { LOCALES } from '@contract/shared/i18n/locales';
import { useQuery } from '@tanstack/react-query';
import { Button, Skeleton } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { canWrite } from '../../../shared/access';
import { qk } from '../../../shared/api/queryKeys';
import {
  DataCard,
  ErrorState,
  PageHeader,
} from '../../../shared/components/DataStates';
import { Hangtag } from '../../../shared/components/Hangtag';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { productsApi, variantsApi } from '../api/productsApi';
import { useBrands, useCategories } from '../api/useReference';
import { VariantGroups } from '../components/VariantGroups';

export function ProductDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams();
  const label = useDisplayName();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('catalog', role);

  const productId = Number(params.id);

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

  const row = product.data;
  const named = <T extends { id: number; name: string }>(
    rows: T[] | undefined,
    id: number | null,
  ) => {
    const found = id === null ? undefined : rows?.find((r) => r.id === id);
    return found ? label(found) : null;
  };

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader
        title={row ? label(row) : t('nav.products')}
        action={
          mayWrite && (
            <Button
              type="primary"
              data-action="edit"
              icon={<Icons.edit size={16} />}
              onClick={() => void navigate(`/products/${productId}/edit`)}
            >
              {t('reference.edit')}
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-5">
        <DataCard>
          <div className="p-5">
            {row ? (
              <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
                <Fact label={t('products.code')} mono>
                  {row.code}
                </Fact>
                <Fact label={t('products.category')}>
                  {named(categories.data, row.categoryId)}
                </Fact>
                <Fact label={t('products.brand')}>
                  {named(brands.data, row.brandId)}
                </Fact>
                <Fact label={t('reference.status')}>
                  <Hangtag variant={row.isActive ? 'success' : 'neutral'}>
                    {t(
                      row.isActive ? 'reference.active' : 'reference.inactive',
                    )}
                  </Hangtag>
                </Fact>

                {LOCALES.map((locale) => (
                  <Fact key={locale} label={t(`lang.${locale}`)}>
                    {row.translations?.[locale]}
                  </Fact>
                ))}

                {row.notes && (
                  <Fact label={t('products.notes')} className="col-span-full">
                    <span className="whitespace-pre-wrap">{row.notes}</span>
                  </Fact>
                )}
              </dl>
            ) : (
              <Skeleton active paragraph={{ rows: 2 }} />
            )}
          </div>
        </DataCard>

        <DataCard>
          <div className="border-b border-line px-5 py-4">
            <h3 className="m-0 text-base font-medium">
              {t('products.variantsTitle')}
            </h3>
          </div>
          <div className="p-5">
            <VariantGroups
              existing={{
                productId,
                variants: variants.data ?? [],
                loading: variants.isPending,
                mayWrite: false,
              }}
            />
          </div>
        </DataCard>
      </div>
    </div>
  );
}

function Fact({
  label,
  mono,
  className,
  children,
}: {
  label: string;
  mono?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-xs text-ink-secondary">{label}</dt>
      <dd
        className={`m-0 mt-1 text-sm ${mono ? 'font-mono' : ''} ${
          children ? '' : 'text-ink-tertiary'
        }`}
      >
        {children || '—'}
      </dd>
    </div>
  );
}
