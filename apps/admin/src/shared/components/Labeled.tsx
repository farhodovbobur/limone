import type { ReactNode } from 'react';
import { Req } from './Req';

export function Labeled({
  label,
  required,
  className,
  children,
}: {
  label: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
        {label}
        {required && <Req />}
      </span>
      {children}
    </label>
  );
}
