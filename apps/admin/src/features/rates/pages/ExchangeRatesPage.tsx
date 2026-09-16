import { useQuery } from '@tanstack/react-query';
import { Button } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { canWrite } from '../../../shared/access';
import {
  DataCard,
  EmptyState,
  ErrorState,
  PageHeader,
} from '../../../shared/components/DataStates';
import { Hangtag } from '../../../shared/components/Hangtag';
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from '../../../shared/components/ResponsiveTable';
import { money } from '../../../shared/i18n/money';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { ratesApi, type ExchangeRate } from '../api/ratesApi';
import { RateDrawer } from '../components/RateDrawer';
import { showDate } from '../../../shared/dates';

export function ExchangeRatesPage() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('rates', role);
  const [drawer, setDrawer] = useState<{ rate?: ExchangeRate } | null>(null);

  const rates = useQuery({
    queryKey: ['rates'],
    queryFn: () => ratesApi.list(),
  });

  const columns: ResponsiveColumn<ExchangeRate>[] = [
    {
      title: t('rates.date'),
      dataIndex: 'date',
      card: 'title',
      render: (v: string) => (
        <span className="font-medium tabular-nums">{showDate(v)}</span>
      ),
    },
    {
      title: t('rates.rate'),
      dataIndex: 'rate',
      card: 'meta',
      render: (v: string) => (
        <span className="tabular-nums">
          {money(v)}
          <span className="ml-1 text-ink-tertiary">{t('rates.uzs')}</span>
        </span>
      ),
    },
    {
      title: t('rates.source'),
      dataIndex: 'source',
      card: 'badge',
      render: (v: string) => (
        <Hangtag variant={v === 'CBU' ? 'success' : 'role'}>
          {t(`rates.src.${v}`)}
        </Hangtag>
      ),
    },
  ];

  if (mayWrite) {
    columns.push({
      title: <span className="block text-right">{t('reference.actions')}</span>,
      key: 'actions',
      card: 'actions',
      render: (_, row) => (
        <div className="flex items-center justify-end">
          <button
            type="button"
            title={t('rates.editRate')}
            onClick={() => setDrawer({ rate: row })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 hover:text-olive-800 active:bg-olive-200"
          >
            <Icons.edit size={17} />
          </button>
        </div>
      ),
    });
  }

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader
        title={t('nav.rates')}
        action={
          mayWrite && (
            <Button
              data-action="add"
              type="primary"
              icon={<Icons.plus size={17} />}
              onClick={() => setDrawer({})}
            >
              {t('rates.add')}
            </Button>
          )
        }
      />

      <DataCard>
        {rates.isError ? (
          <ErrorState onRetry={() => void rates.refetch()} />
        ) : (
          <ResponsiveTable<ExchangeRate>
            rowKey="id"
            columns={columns}
            dataSource={rates.data ?? []}
            loading={rates.isPending}
            locale={{
              emptyText: (
                <EmptyState
                  title={t('rates.emptyTitle')}
                  body={t('rates.emptyBody')}
                />
              ),
            }}
            pagination={{
              pageSize: 12,
              hideOnSinglePage: false,
              showTotal: (total, range) =>
                t('reference.showing', {
                  from: range[0],
                  to: range[1],
                  total,
                }),
            }}
          />
        )}
      </DataCard>

      {drawer && (
        <RateDrawer rate={drawer.rate} onClose={() => setDrawer(null)} />
      )}
    </div>
  );
}
