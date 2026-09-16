import { Pagination, Spin, Table } from 'antd';
import type { TableProps } from 'antd';
import type { ColumnType } from 'antd/es/table';
import { Fragment, type Key, type ReactNode, useState } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';

export type CardSlot = 'title' | 'badge' | 'meta' | 'actions';

export type ResponsiveColumn<T> = ColumnType<T> & { card?: CardSlot };

const TABLE_QUERY = '(min-width: 768px)';

const PAGE_SIZES = [10, 20, 50];

interface ResponsiveTableProps<T> extends Omit<TableProps<T>, 'columns'> {
  columns: ResponsiveColumn<T>[];
}

function usePagination<T>(pagination: ResponsiveTableProps<T>['pagination']) {
  const [chosen, setChosen] = useState<number | null>(null);
  if (pagination === false) return false as const;

  return {
    showSizeChanger: { showSearch: false },
    pageSizeOptions: PAGE_SIZES,
    responsive: true,
    className: 'px-4 pager-3col',
    ...pagination,
    ...(pagination?.onChange
      ? null
      : {
          pageSize: chosen ?? pagination?.pageSize ?? PAGE_SIZES[0],
          onShowSizeChange: (_current: number, size: number) => setChosen(size),
        }),
  };
}

export function ResponsiveTable<T extends object>(
  props: ResponsiveTableProps<T>,
) {
  const asTable = useMediaQuery(TABLE_QUERY);
  const pagination = usePagination(props.pagination);
  return asTable ? (
    <Table<T> {...props} pagination={pagination} />
  ) : (
    <StackedList {...props} pagination={pagination} />
  );
}

const isSpanWrapper = (v: unknown): v is { children?: ReactNode } =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  !('$$typeof' in v) &&
  'children' in v;

function cellOf<T>(col: ResponsiveColumn<T>, row: T, index: number): ReactNode {
  const value =
    col.dataIndex == null
      ? undefined
      : (row as Record<string, unknown>)[String(col.dataIndex)];
  if (!col.render) return value as ReactNode;
  const rendered = col.render(value, row, index);
  return isSpanWrapper(rendered)
    ? (rendered.children ?? null)
    : (rendered as ReactNode);
}

const columnKey = <T,>(col: ResponsiveColumn<T>, i: number): Key =>
  col.key ?? (col.dataIndex == null ? i : String(col.dataIndex));

function StackedList<T extends object>({
  columns,
  dataSource,
  rowKey,
  loading,
  locale,
  pagination,
  onRow,
}: ResponsiveTableProps<T>) {
  const [page, setPage] = useState(1);
  const rows = dataSource ?? [];

  const slot = (name: CardSlot) => columns.filter((c) => c.card === name);
  const titles = slot('title');
  const badges = slot('badge');
  const metas = slot('meta');
  const actions = slot('actions');

  const remote = pagination !== false && pagination?.onChange !== undefined;
  const pageSize =
    pagination === false ? 0 : (pagination?.pageSize ?? PAGE_SIZES[0]);
  const total = remote ? (pagination.total ?? rows.length) : rows.length;
  const pageCount = pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const current = Math.min(
    remote ? (pagination.current ?? 1) : page,
    pageCount,
  );
  const from = pageSize ? (current - 1) * pageSize : 0;
  const visible =
    remote || !pageSize ? rows : rows.slice(from, from + pageSize);

  if (loading) {
    return (
      <div className="flex justify-center px-5 py-14">
        <Spin />
      </div>
    );
  }

  if (rows.length === 0) {
    const empty = locale?.emptyText;
    return <>{typeof empty === 'function' ? empty() : empty}</>;
  }

  const rowKeyOf = (row: T, i: number): Key => {
    if (typeof rowKey === 'function') return rowKey(row, i);
    if (typeof rowKey === 'string') {
      return (row as Record<string, unknown>)[rowKey] as Key;
    }
    return i;
  };

  return (
    <div>
      <div className="divide-y divide-line/60">
        {visible.map((row, i) => {
          const { className: rowClass, ...rowProps } = onRow?.(row, i) ?? {};
          return (
            <div
              key={rowKeyOf(row, i)}
              {...rowProps}
              className={`flex flex-col gap-2.5 px-4 py-3.5 ${rowClass ?? ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {titles.map((c, ci) => (
                    <Fragment key={columnKey(c, ci)}>
                      {cellOf(c, row, i)}
                    </Fragment>
                  ))}
                </div>
                {actions.length > 0 && (
                  <div className="flex shrink-0 items-center">
                    {actions.map((c, ci) => (
                      <Fragment key={columnKey(c, ci)}>
                        {cellOf(c, row, i)}
                      </Fragment>
                    ))}
                  </div>
                )}
              </div>

              {badges.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {badges.map((c, ci) => (
                    <Fragment key={columnKey(c, ci)}>
                      {cellOf(c, row, i)}
                    </Fragment>
                  ))}
                </div>
              )}

              {metas.length > 0 && (
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
                  {metas.map((c, ci) => (
                    <Fragment key={columnKey(c, ci)}>
                      <dt className="text-ink-tertiary">
                        {typeof c.title === 'function' ? null : c.title}
                      </dt>
                      <dd className="m-0 min-w-0 text-ink-secondary">
                        {cellOf(c, row, i)}
                      </dd>
                    </Fragment>
                  ))}
                </dl>
              )}
            </div>
          );
        })}
      </div>

      {pagination !== false && (
        <div className="flex flex-col items-center gap-1.5 border-t border-line/60 px-4 py-3">
          {pagination?.showTotal && (
            <span className="text-xs text-ink-tertiary">
              {pagination.showTotal(total, [from + 1, from + visible.length])}
            </span>
          )}
          <Pagination
            className="flex-wrap justify-center gap-y-1"
            current={current}
            pageSize={pageSize}
            total={total}
            onChange={(next, size) =>
              remote ? pagination.onChange?.(next, size) : setPage(next)
            }
            showLessItems
            showSizeChanger={false}
            hideOnSinglePage={pagination?.hideOnSinglePage}
          />
        </div>
      )}
    </div>
  );
}
