import { useQuery } from '@tanstack/react-query';
import { Button, Input, Select, Switch } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { canWrite } from '../../../shared/access';
import {
  DataCard,
  EmptyState,
  ErrorState,
  PageHeader,
  Toolbar,
} from '../../../shared/components/DataStates';
import { Hangtag } from '../../../shared/components/Hangtag';
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from '../../../shared/components/ResponsiveTable';
import {
  useDisplayName,
  useNameCompare,
  type Named,
} from '../../../shared/i18n/useDisplayName';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { productsApi, type Product } from '../api/productsApi';
import { useBrands, useCategories } from '../api/useReference';
import { qk } from '../../../shared/api/queryKeys';

const ALL = 'all';

export function ProductsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const label = useDisplayName();
  const compareNames = useNameCompare();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('catalog', role);

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<number | typeof ALL>(ALL);
  const [brandId, setBrandId] = useState<number | typeof ALL>(ALL);
  const [includeInactive, setIncludeInactive] = useState(false);

  const filter = {
    includeInactive,
    categoryId: categoryId === ALL ? undefined : categoryId,
    brandId: brandId === ALL ? undefined : brandId,
  };

  const products = useQuery({
    queryKey: qk.products(filter),
    queryFn: () => productsApi.list(filter),
  });

  const categories = useCategories();
  const brands = useBrands();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.data ?? [];
    return (products.data ?? []).filter((p) =>
      [p.name, p.code ?? '', ...Object.values(p.translations ?? {})]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [products.data, query]);

  const columns: ResponsiveColumn<Product>[] = [
    {
      title: t('products.th.name'),
      key: 'name',
      card: 'title',
      sorter: compareNames,
      defaultSortOrder: 'ascend',
      render: (_, p) => (
        <span className="flex flex-col leading-tight">
          <span className="font-medium whitespace-nowrap">{label(p)}</span>
          {p.code && (
            <span className="font-mono text-xs text-ink-tertiary">
              {p.code}
            </span>
          )}
        </span>
      ),
    },
    {
      title: t('products.th.category'),
      key: 'category',
      card: 'meta',
      render: (_, p) => (
        <span className="text-ink-secondary">
          {p.category ? label(p.category) : '—'}
        </span>
      ),
    },
    {
      title: t('products.th.brand'),
      key: 'brand',
      card: 'meta',
      render: (_, p) => (
        <span className="text-ink-secondary">
          {p.brand ? label(p.brand) : '—'}
        </span>
      ),
    },
    {
      title: t('products.th.variants'),
      key: 'variants',
      card: 'meta',
      align: 'right',
      render: (_, p) =>
        p.variantCount === 0 ? (
          <span
            className="font-medium text-danger tabular-nums"
            title={t('products.noVariantsYet')}
          >
            0
          </span>
        ) : (
          <span className="text-ink-secondary tabular-nums">
            {p.variantCount ?? '—'}
          </span>
        ),
    },
    {
      title: t('reference.status'),
      dataIndex: 'isActive',
      card: 'badge',
      render: (active: boolean) =>
        active ? (
          <Hangtag variant="success">{t('reference.active')}</Hangtag>
        ) : (
          <Hangtag variant="neutral">{t('reference.inactive')}</Hangtag>
        ),
    },
    {
      title: <span className="block text-right">{t('reference.actions')}</span>,
      key: 'actions',
      card: 'actions',
      render: (_, p) => (
        <div className="flex items-center justify-end">
          <button
            type="button"
            title={t('products.open')}
            onClick={(e) => {
              e.stopPropagation();
              void navigate(`/products/${p.id}`);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 hover:text-olive-800 active:bg-olive-200"
          >
            <Icons.caretRight size={17} />
          </button>
        </div>
      ),
    },
  ];

  const filtering =
    query.trim() !== '' || categoryId !== ALL || brandId !== ALL;

  const options = <T extends Named & { id: number }>(
    rows: T[] | undefined,
    allLabel: string,
  ) => [
    { value: ALL, label: allLabel },
    ...(rows ?? []).map((r) => ({ value: r.id, label: label(r) })),
  ];

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader
        title={t('nav.products')}
        action={
          mayWrite && (
            <Button
              data-action="add"
              type="primary"
              icon={<Icons.plus size={17} />}
              onClick={() => void navigate('/products/create')}
            >
              {t('products.add')}
            </Button>
          )
        }
      />

      <DataCard>
        <Toolbar>
          <Input
            className="max-w-85 min-w-50 flex-1"
            prefix={<Icons.search size={16} className="text-ink-tertiary" />}
            placeholder={t('products.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            allowClear
          />
          <Select
            className="w-full sm:w-47.5"
            value={categoryId}
            onChange={setCategoryId}
            loading={categories.isPending}
            options={options(categories.data, t('products.allCategories'))}
          />
          <Select
            className="w-full sm:w-47.5"
            value={brandId}
            onChange={setBrandId}
            loading={brands.isPending}
            options={options(brands.data, t('products.allBrands'))}
          />
          <label className="flex items-center gap-2 text-[13px] text-ink-secondary">
            <Switch
              size="small"
              checked={includeInactive}
              onChange={setIncludeInactive}
            />
            {t('products.showInactive')}
          </label>
        </Toolbar>

        {products.isError ? (
          <ErrorState onRetry={() => void products.refetch()} />
        ) : (
          <ResponsiveTable<Product>
            rowKey="id"
            columns={columns}
            dataSource={filtered}
            loading={products.isPending}
            onRow={(p) => ({
              onClick: () => void navigate(`/products/${p.id}`),
              className: 'cursor-pointer',
            })}
            locale={{
              emptyText: (
                <EmptyState
                  title={t(
                    filtering ? 'products.noMatch' : 'products.emptyTitle',
                  )}
                  body={t(
                    filtering ? 'products.noMatchBody' : 'products.emptyBody',
                  )}
                  action={
                    filtering ? (
                      <Button
                        onClick={() => {
                          setQuery('');
                          setCategoryId(ALL);
                          setBrandId(ALL);
                        }}
                      >
                        {t('products.clearFilters')}
                      </Button>
                    ) : (
                      mayWrite && (
                        <Button
                          type="primary"
                          icon={<Icons.plus size={15} />}
                          onClick={() => void navigate('/products/create')}
                        >
                          {t('products.add')}
                        </Button>
                      )
                    )
                  }
                />
              ),
            }}
            pagination={{
              pageSize: 10,
              hideOnSinglePage: false,
              showTotal: (total, range) =>
                t('products.showing', {
                  from: range[0],
                  to: range[1],
                  total,
                }),
            }}
          />
        )}
      </DataCard>
    </div>
  );
}
