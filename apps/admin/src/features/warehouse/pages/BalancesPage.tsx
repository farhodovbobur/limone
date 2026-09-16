import { useQuery } from '@tanstack/react-query';
import { Button, Select } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { canWrite } from '../../../shared/access';
import { ColorDot } from '../../../shared/components/ColorDot';
import {
  DataCard,
  EmptyState,
  ErrorState,
  PageHeader,
  Toolbar,
} from '../../../shared/components/DataStates';
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from '../../../shared/components/ResponsiveTable';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import { useVariantLabel } from '../../../shared/i18n/useVariantLabel';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { productsApi } from '../../catalog/api/productsApi';
import { balancesApi, type Balance } from '../api/warehouseApi';
import { qk } from '../../../shared/api/queryKeys';

const ALL = 'all';

export function BalancesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const label = useDisplayName();
  const variantText = useVariantLabel();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('warehouse', role);

  const [productId, setProductId] = useState<number | typeof ALL>(ALL);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filter = {
    inStock: true,
    productId: productId === ALL ? undefined : productId,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };

  const balances = useQuery({
    queryKey: qk.balances(filter),
    queryFn: () => balancesApi.list(filter),
  });

  const products = useQuery({
    queryKey: qk.products(),
    queryFn: () => productsApi.list(),
  });

  const columns: ResponsiveColumn<Balance>[] = [
    {
      title: t('warehouse.variant'),
      key: 'variant',
      card: 'title',
      render: (_, row) => (
        <span className="flex flex-col leading-tight">
          <span className="flex items-center gap-2 font-medium">
            <ColorDot hex={row.variant.color?.hex ?? null} />
            {variantText(row.variant)}
          </span>
          <span className="font-mono text-xs text-ink-tertiary">
            {row.variant.sku}
          </span>
        </span>
      ),
    },
    {
      title: t('warehouse.qty'),
      key: 'qty',
      card: 'meta',
      align: 'right',
      render: (_, row) => (
        <span
          className={`font-medium tabular-nums ${
            row.qty === 0 ? 'text-ink-tertiary' : ''
          }`}
        >
          {row.qty}
        </span>
      ),
    },
    {
      title: <span className="block text-right">{t('reference.actions')}</span>,
      key: 'actions',
      card: 'actions',
      render: (_, row) => (
        <div className="flex items-center justify-end">
          <button
            type="button"
            title={t('warehouse.movementsOf')}
            onClick={() =>
              void navigate(`/warehouse/movements?variantId=${row.variantId}`)
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 hover:text-olive-800 active:bg-olive-200"
          >
            <Icons.caretRight size={17} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader
        title={t('nav.stock')}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              icon={<Icons.reports size={16} />}
              onClick={() => void navigate('/warehouse/movements')}
            >
              {t('nav.movements')}
            </Button>
            {mayWrite && (
              <>
                <Button onClick={() => void navigate('/warehouse/count')}>
                  {t('warehouse.kind.count.title')}
                </Button>
                <Button
                  data-action="add"
                  type="primary"
                  icon={<Icons.plus size={17} />}
                  onClick={() => void navigate('/warehouse/opening')}
                >
                  {t('warehouse.kind.opening.title')}
                </Button>
              </>
            )}
          </div>
        }
      />

      <DataCard>
        <Toolbar>
          <Select
            className="w-full sm:w-60"
            value={productId}
            onChange={(v: number | typeof ALL) => {
              setProductId(v);
              setPage(1);
            }}
            showSearch={{ optionFilterProp: 'label' }}
            loading={products.isPending}
            options={[
              { value: ALL, label: t('warehouse.allProducts') },
              ...(products.data ?? []).map((p) => ({
                value: p.id,
                label: label(p),
              })),
            ]}
          />
        </Toolbar>

        {balances.isError ? (
          <ErrorState onRetry={() => void balances.refetch()} />
        ) : (
          <ResponsiveTable<Balance>
            rowKey="id"
            columns={columns}
            dataSource={balances.data?.rows ?? []}
            loading={balances.isPending}
            locale={{
              emptyText: (
                <EmptyState
                  title={t('warehouse.emptyTitle')}
                  body={t('warehouse.emptyBody')}
                  action={
                    mayWrite ? (
                      <Button
                        type="primary"
                        icon={<Icons.plus size={15} />}
                        onClick={() => void navigate('/warehouse/opening')}
                      >
                        {t('warehouse.kind.opening.title')}
                      </Button>
                    ) : undefined
                  }
                />
              ),
            }}
            pagination={{
              current: page,
              pageSize,
              total: balances.data?.total ?? 0,
              hideOnSinglePage: false,
              onChange: (next, size) => {
                setPage(next);
                setPageSize(size);
              },
              showTotal: (total, range) =>
                t('warehouse.showing', {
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
