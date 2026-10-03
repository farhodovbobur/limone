import { useQuery } from '@tanstack/react-query';
import { Button, Select } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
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
import { showDate } from '../../../shared/dates';
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from '../../../shared/components/ResponsiveTable';
import { useVariantLabel } from '../../../shared/i18n/useVariantLabel';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { variantsApi } from '../../catalog/api/productsApi';
import {
  DocumentType,
  movementsApi,
  OWNED_BY_SALES,
  type Movement,
} from '../api/warehouseApi';
import { CorrectionModal } from '../components/CorrectionModal';
import { qk } from '../../../shared/api/queryKeys';

const ALL = 'all';

const ACTION_BUTTON =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 hover:text-olive-800 active:bg-olive-200';

const BADGE: Record<DocumentType, 'role' | 'success' | 'neutral'> = {
  [DocumentType.OPENING]: 'success',
  [DocumentType.ISSUE]: 'neutral',
  [DocumentType.SALE]: 'neutral',
  [DocumentType.RETURN]: 'success',
  [DocumentType.ADJUSTMENT]: 'role',
  [DocumentType.REVERSAL]: 'neutral',
};

const correctable = (type: DocumentType): boolean =>
  type !== DocumentType.REVERSAL && !OWNED_BY_SALES.has(type);

export function MovementsPage() {
  const { t } = useTranslation();
  const variantText = useVariantLabel();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('warehouse', role);

  const [params, setParams] = useSearchParams();
  const fromUrl = Number(params.get('variantId'));
  const variantId = Number.isInteger(fromUrl) && fromUrl > 0 ? fromUrl : ALL;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [correcting, setCorrecting] = useState<Movement | null>(null);

  const filter = {
    variantId: variantId === ALL ? undefined : variantId,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };

  const movements = useQuery({
    queryKey: qk.movements(filter),
    queryFn: () => movementsApi.history(filter),
  });

  const variants = useQuery({
    queryKey: qk.variants(undefined, true),
    queryFn: () => variantsApi.list(undefined, true),
  });

  const byId = useMemo(
    () => new Map((variants.data ?? []).map((v) => [v.id, v])),
    [variants.data],
  );

  const columns: ResponsiveColumn<Movement>[] = [
    {
      title: t('warehouse.document'),
      key: 'document',
      card: 'title',
      render: (_, row) => (
        <span className="flex flex-col leading-tight">
          <span className="font-mono text-[13px] font-medium">
            {row.document.number}
          </span>
          <span className="text-xs text-ink-tertiary tabular-nums">
            {showDate(row.document.date)}
          </span>
        </span>
      ),
    },
    {
      title: t('warehouse.type'),
      key: 'type',
      card: 'badge',
      render: (_, row) => (
        <Hangtag variant={BADGE[row.document.type]}>
          {t(`warehouse.docType.${row.document.type}`)}
        </Hangtag>
      ),
    },
    {
      title: t('warehouse.variant'),
      key: 'variant',
      card: 'meta',
      render: (_, row) => {
        const variant = byId.get(row.variantId);
        return (
          <span className="flex flex-col leading-tight">
            <span>{variant ? variantText(variant) : `#${row.variantId}`}</span>
            {variant && (
              <span className="font-mono text-xs text-ink-tertiary">
                {variant.sku}
              </span>
            )}
          </span>
        );
      },
    },
    {
      title: t('warehouse.qty'),
      key: 'qty',
      card: 'meta',
      align: 'right',
      render: (_, row) => (
        <span
          className={`font-medium tabular-nums ${
            row.qty < 0 ? 'text-danger' : 'text-success'
          }`}
        >
          {row.qty > 0 ? `+${row.qty}` : row.qty}
        </span>
      ),
    },
    {
      title: <span className="block text-right">{t('reference.actions')}</span>,
      key: 'actions',
      card: 'actions',
      render: (_, row) => (
        <div className="flex items-center justify-end">
          {mayWrite && correctable(row.document.type) && (
            <button
              type="button"
              data-action="correct"
              title={t('warehouse.correctLine')}
              onClick={() => setCorrecting(row)}
              className={ACTION_BUTTON}
            >
              <Icons.retry size={17} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader title={t('nav.movements')} />

      <DataCard>
        <Toolbar>
          <Select
            className="w-full sm:w-75"
            value={variantId}
            onChange={(v: number | typeof ALL) => {
              setParams(v === ALL ? {} : { variantId: String(v) });
              setPage(1);
            }}
            showSearch={{ optionFilterProp: 'label' }}
            loading={variants.isPending}
            options={[
              { value: ALL, label: t('warehouse.allVariants') },
              ...(variants.data ?? []).map((v) => ({
                value: v.id,
                label: `${variantText(v)} · ${v.sku}`,
              })),
            ]}
          />
          {variantId !== ALL && (
            <Button onClick={() => setParams({})}>
              {t('products.clearFilters')}
            </Button>
          )}
        </Toolbar>

        {movements.isError ? (
          <ErrorState onRetry={() => void movements.refetch()} />
        ) : (
          <ResponsiveTable<Movement>
            rowKey="id"
            columns={columns}
            dataSource={movements.data?.rows ?? []}
            loading={movements.isPending}
            locale={{
              emptyText: (
                <EmptyState
                  title={t('warehouse.noMovesTitle')}
                  body={t('warehouse.noMovesBody')}
                />
              ),
            }}
            pagination={{
              current: page,
              pageSize,
              total: movements.data?.total ?? 0,
              hideOnSinglePage: false,
              onChange: (next, size) => {
                setPage(next);
                setPageSize(size);
              },
              showTotal: (total, range) =>
                t('warehouse.showingMoves', {
                  from: range[0],
                  to: range[1],
                  total,
                }),
            }}
          />
        )}
      </DataCard>

      {correcting && (
        <CorrectionModal
          movement={correcting}
          label={(() => {
            const variant = byId.get(correcting.variantId);
            return variant ? variantText(variant) : `#${correcting.variantId}`;
          })()}
          onClose={() => setCorrecting(null)}
        />
      )}
    </div>
  );
}
