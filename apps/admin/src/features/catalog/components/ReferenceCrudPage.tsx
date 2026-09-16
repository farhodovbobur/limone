import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Input, Switch } from 'antd';
import { useMemo, useState } from 'react';
import type { FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { useAuthStore } from '../../auth/store/authStore';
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
} from '../../../shared/i18n/useDisplayName';
import { Icons } from '../../../shared/icons';
import type { ReferenceRow } from '../api/referenceApi';
import { ReferenceDrawer } from './ReferenceDrawer';
import type { ReferenceConfig, ReferenceFormBase } from './referenceConfig';

export function ReferenceCrudPage<
  TRow extends ReferenceRow,
  TForm extends ReferenceFormBase & FieldValues,
>({ config }: { config: ReferenceConfig<TRow, TForm> }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const label = useDisplayName();
  const compareNames = useNameCompare();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('catalog', role);

  const [query, setQuery] = useState('');
  const [showRetired, setShowRetired] = useState(false);
  const [drawer, setDrawer] = useState<{ row?: TRow } | null>(null);

  const rows = useQuery({
    queryKey: ['reference', config.key, showRetired],
    queryFn: () => config.api.list(showRetired),
  });

  const toggleActive = useMutation({
    mutationFn: (row: TRow) =>
      config.api.update(row.id, { isActive: !row.isActive }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({
        queryKey: ['reference', config.key],
      });
      message.success(
        t(saved.isActive ? 'reference.restored' : 'reference.retired', {
          name: label(saved),
        }),
      );
    },
    onError: () => {
      message.error(t('data.errBody'));
    },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows.data ?? [];
    return (rows.data ?? []).filter((row) =>
      [
        row.name,
        ...Object.values(row.translations ?? {}),
        config.searchText?.(row) ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [rows.data, query, config]);

  const extra = config.columns?.(t) ?? [];
  const ownsOrder = extra.some((c) => c.defaultSortOrder);

  const columns: ResponsiveColumn<TRow>[] = [
    {
      title: t('reference.name'),
      key: 'name',
      card: 'title',
      sorter: compareNames,
      defaultSortOrder: ownsOrder ? undefined : 'ascend',
      render: (_, row) => (
        <div className="flex items-center gap-2.5">
          {config.nameMedia?.(row)}
          <span className="font-medium whitespace-nowrap">{label(row)}</span>
        </div>
      ),
    },
    ...extra,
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
  ];

  if (mayWrite) {
    columns.push({
      title: <span className="block text-right">{t('reference.actions')}</span>,
      key: 'actions',
      card: 'actions',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            title={t('reference.edit')}
            onClick={() => setDrawer({ row })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 hover:text-olive-800 active:bg-olive-200"
          >
            <Icons.edit size={17} />
          </button>
          <button
            type="button"
            title={t(row.isActive ? 'reference.retire' : 'reference.restore')}
            onClick={() => toggleActive.mutate(row)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg u-focus transition-colors pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-olive-100 active:bg-olive-200 ${
              row.isActive
                ? 'text-ink-secondary hover:text-olive-800'
                : 'text-success'
            }`}
          >
            <Icons.power size={17} />
          </button>
        </div>
      ),
    });
  }

  const filtering = query.trim() !== '';

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader
        title={t(`nav.${config.key}`)}
        action={
          mayWrite && (
            <Button
              data-action="add"
              type="primary"
              icon={<Icons.plus size={17} />}
              onClick={() => setDrawer({})}
            >
              {t('reference.add')}
            </Button>
          )
        }
      />

      <DataCard>
        <Toolbar>
          <Input
            className="max-w-85 min-w-50 flex-1"
            prefix={<Icons.search size={16} className="text-ink-tertiary" />}
            placeholder={t('reference.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            allowClear
          />
          <label className="flex items-center gap-2 text-[13px] text-ink-secondary">
            <Switch
              size="small"
              checked={showRetired}
              onChange={setShowRetired}
            />
            {t('reference.showRetired')}
          </label>
        </Toolbar>

        {rows.isError ? (
          <ErrorState onRetry={() => void rows.refetch()} />
        ) : (
          <ResponsiveTable<TRow>
            rowKey="id"
            columns={columns}
            dataSource={filtered}
            loading={rows.isPending}
            locale={{
              emptyText: (
                <EmptyState
                  title={t(
                    filtering ? 'reference.noMatch' : 'reference.emptyTitle',
                    { what: t(`reference.many.${config.key}`) },
                  )}
                  body={t(
                    filtering ? 'reference.noMatchBody' : 'reference.emptyBody',
                  )}
                  action={
                    filtering ? (
                      <Button onClick={() => setQuery('')}>
                        {t('reference.clearSearch')}
                      </Button>
                    ) : (
                      mayWrite && (
                        <Button
                          type="primary"
                          icon={<Icons.plus size={15} />}
                          onClick={() => setDrawer({})}
                        >
                          {t('reference.add')}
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
        <ReferenceDrawer
          config={config}
          row={drawer.row}
          onClose={() => setDrawer(null)}
        />
      )}
    </div>
  );
}
