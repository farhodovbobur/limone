import type { KeyboardEvent } from 'react';

export function blockNonDigits(e: KeyboardEvent<HTMLInputElement>): void {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.length === 1 && !/[\d.]/.test(e.key)) e.preventDefault();
}

export function groupThousands(value: string | number | undefined): string {
  const [whole = '', fraction] = String(value ?? '').split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

export function parseGrouped(display: string | undefined): number {
  const digits = (display ?? '').replace(/[^\d.]/g, '');
  return (digits === '' ? '' : Number(digits)) as number;
}
