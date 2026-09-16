import { Skeleton } from 'antd';
import type { ReactNode } from 'react';

export function StatTile({
  label,
  value,
  note,
  loading,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  loading?: boolean;
}) {
  return (
    <div className="min-w-55 flex-1 rounded-2xl border border-line bg-surface px-5 py-4">
      <div className="text-[13px] text-ink-secondary">{label}</div>
      {loading ? (
        <Skeleton.Input active size="small" className="mt-2" />
      ) : (
        <div className="mt-1 text-2xl font-medium tabular-nums">{value}</div>
      )}
      {note && <div className="mt-1 text-xs text-ink-tertiary">{note}</div>}
    </div>
  );
}
