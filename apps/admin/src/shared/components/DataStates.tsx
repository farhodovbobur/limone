import { Button } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '../icons';

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-16 text-center">
      <span className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-full bg-danger-fill text-danger">
        <Icons.warning size={26} />
      </span>
      <h3 className="m-0 text-base font-medium">{t('data.errTitle')}</h3>
      <p className="m-0 max-w-85 text-[13px] text-ink-secondary">
        {t('data.errBody')}
      </p>
      <Button
        type="primary"
        className="mt-3.5"
        icon={<Icons.retry size={15} />}
        onClick={onRetry}
      >
        {t('data.retry')}
      </Button>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-14 text-center">
      <span className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-full bg-olive-50 text-olive-600">
        <Icons.inbox size={26} />
      </span>
      <h3 className="m-0 text-base font-medium text-ink">{title}</h3>
      <p className="m-0 max-w-85 text-[13px] text-ink-secondary">{body}</p>
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

export function DataCard({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
      {children}
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-4">
      <h2 className="m-0 text-lg font-medium">{title}</h2>
      {action}
    </div>
  );
}
