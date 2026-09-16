import { useQuery } from '@tanstack/react-query';
import { Button, DatePicker, Input, Select, Switch } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { Hangtag } from '../../../shared/components/Hangtag';
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from '../../../shared/components/ResponsiveTable';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import { money } from '../../../shared/i18n/money';
import { useVariantLabel } from '../../../shared/i18n/useVariantLabel';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { productsApi } from '../../catalog/api/productsApi';
import type { ProductVariant } from '../../catalog/api/productsApi';
import { pricesApi, type PriceListRow } from '../api/pricesApi';
import { marginPercent } from '../margin';
import { PriceDrawer } from '../components/PriceDrawer';
import { PriceHistoryDrawer } from '../components/PriceHistoryDrawer';
import {
  DISPLAY_DATE,
  showDate,
  WIRE_DATE,
  wireToday,
} from '../../../shared/dates';
import { qk } from '../../../shared/api/queryKeys';

const ALL = 'all';

export function PricesPage() {
  const { t } = useTranslation();
  const label = useDisplayName();
  const variantText = useVariantLabel();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('prices', role);

  const [date, setDate] = useState(wireToday);
  const [productId, setProductId] = useState<number | typeof ALL>(ALL);
  const [onlyUnpriced, setOnlyUnpriced] = useState(false);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState<{ variantId?: number } | null>(null);
  const [history, setHistory] = useState<ProductVariant | null>(null);

  const forProduct = productId === ALL ? undefined : productId;

  const prices = useQuery({
    queryKey: qk.prices(date, forProduct),
    queryFn: () => pricesApi.list(date, forProduct),
  });

  const products = useQuery({
    queryKey: qk.products(),
    queryFn: () => productsApi.list(),
  });

  const filtered = useMemo(() => {
    const rows = prices.data ?? [];
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyUnpriced && r.price !== null) return false;
      if (!q) return true;
      return `${variantText(r.variant)} ${r.variant.sku}`
        .toLowerCase()
        .includes(q);
    });
  }, [prices.data, query, onlyUnpriced, variantText]);

  const columns: ResponsiveColumn<PriceListRow>[] = [
    {
      title: t('prices.variant'),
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
      title: t('prices.cost'),
      key: 'cost',
      card: 'meta',
      render: (_, row) => (
        <span className="text-ink-secondary tabular-nums">
          {row.price ? money(row.price.cost) : '—'}
        </span>
      ),
    },
    {
      title: t('prices.price'),
      key: 'price',
      card: 'meta',
      render: (_, row) =>
        row.price ? (
          <span className="font-medium tabular-nums">
            {money(row.price.price)}
            <span className="ml-1 text-[13px] font-normal text-ink-tertiary">
              {t(`prices.cur.${row.price.currency}`)}
            </span>
          </span>
        ) : (
          <span className="text-ink-tertiary">—</span>
        ),
    },
    {
      title: `${t('prices.markup')} / ${t('prices.margin')}`,
      key: 'markup',
      card: 'meta',
      render: (_, row) => {
        if (row.price?.markupPercent == null) {
          return <span className="text-ink-tertiary">—</span>;
        }
        const margin = marginPercent(
          Number(row.price.price),
          Number(row.price.cost),
        );
        return (
          <span className="flex flex-col leading-tight tabular-nums">
            <span className="text-ink-secondary">
              {money(row.price.markupPercent)}%
            </span>
            <span className="text-xs text-ink-tertiary">
              {margin === null ? '—' : `${money(margin)}%`}
            </span>
          </span>
        );
      },
    },
    {
      title: t('prices.inForce'),
      key: 'since',
      card: 'badge',
      render: (_, row) =>
        row.price ? (
          <Hangtag variant="role">{showDate(row.price.date)}</Hangtag>
        ) : (
          <Hangtag variant="neutral">{t('prices.noPrice')}</Hangtag>
        ),
    },
    {
      title: <span className="block text-right">{t('reference.actions')}</span>,
      key: 'actions',
      card: 'actions',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            title={t('prices.history')}
            onClick={() => setHistory(row.variant)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 hover:text-olive-800 active:bg-olive-200"
          >
            <Icons.reports size={17} />
          </button>
          {mayWrite && (
            <button
              type="button"
              data-action="price"
              title={t('prices.add')}
              onClick={() => setAdding({ variantId: row.variant.id })}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 hover:text-olive-800 active:bg-olive-200"
            >
              <Icons.plus size={17} />
            </button>
          )}
        </div>
      ),
    },
  ];

  const filtering = query.trim() !== '' || productId !== ALL || onlyUnpriced;

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader
        title={t('nav.prices')}
        action={
          mayWrite && (
            <Button
              data-action="add"
              type="primary"
              icon={<Icons.plus size={17} />}
              onClick={() => setAdding({})}
            >
              {t('prices.add')}
            </Button>
          )
        }
      />

      <DataCard>
        <Toolbar>
          <DatePicker
            className="w-full sm:w-40"
            value={dayjs(date)}
            onChange={(d: Dayjs | null) => d && setDate(d.format(WIRE_DATE))}
            format={DISPLAY_DATE}
            allowClear={false}
          />
          <Input
            className="max-w-85 min-w-50 flex-1"
            prefix={<Icons.search size={16} className="text-ink-tertiary" />}
            placeholder={t('prices.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            allowClear
          />
          <Select
            className="w-full sm:w-47.5"
            value={productId}
            onChange={setProductId}
            showSearch={{ optionFilterProp: 'label' }}
            loading={products.isPending}
            options={[
              { value: ALL, label: t('prices.allProducts') },
              ...(products.data ?? []).map((p) => ({
                value: p.id,
                label: label(p),
              })),
            ]}
          />
          <label className="flex items-center gap-2 text-[13px] text-ink-secondary">
            <Switch
              size="small"
              checked={onlyUnpriced}
              onChange={setOnlyUnpriced}
            />
            {t('prices.onlyUnpriced')}
          </label>
        </Toolbar>

        {prices.isError ? (
          <ErrorState onRetry={() => void prices.refetch()} />
        ) : (
          <ResponsiveTable<PriceListRow>
            rowKey={(row) => row.variant.id}
            columns={columns}
            dataSource={filtered}
            loading={prices.isPending}
            locale={{
              emptyText: (
                <EmptyState
                  title={t(filtering ? 'prices.noMatch' : 'prices.emptyTitle')}
                  body={t(
                    filtering ? 'prices.noMatchBody' : 'prices.emptyBody',
                  )}
                  action={
                    filtering ? (
                      <Button
                        onClick={() => {
                          setQuery('');
                          setProductId(ALL);
                          setOnlyUnpriced(false);
                        }}
                      >
                        {t('products.clearFilters')}
                      </Button>
                    ) : undefined
                  }
                />
              ),
            }}
            pagination={{
              pageSize: 10,
              hideOnSinglePage: false,
              showTotal: (total, range) =>
                t('prices.showing', {
                  from: range[0],
                  to: range[1],
                  total,
                }),
            }}
          />
        )}
      </DataCard>

      {adding && (
        <PriceDrawer
          rows={prices.data ?? []}
          variantId={adding.variantId}
          date={date}
          onClose={() => setAdding(null)}
        />
      )}

      {history && (
        <PriceHistoryDrawer
          variant={history}
          onClose={() => setHistory(null)}
        />
      )}
    </div>
  );
}
