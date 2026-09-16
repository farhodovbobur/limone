import { Button } from 'antd';
import { useTranslation } from 'react-i18next';
import { ColorDot } from '../../../shared/components/ColorDot';
import type { Named } from '../../../shared/i18n/useDisplayName';
import { Icons } from '../../../shared/icons';
import type { ProductVariant } from '../../catalog/api/productsApi';
import type { OpeningEntry } from '../openingEntries';
import { VariantGrid } from './VariantGrid';

export function OpeningEntries({
  entries,
  label,
  variantText,
  onQty,
  onGroupQty,
  onToggle,
  onRemove,
}: {
  entries: OpeningEntry[];
  label: (row: Named) => string;
  variantText: (variant: ProductVariant) => string;
  onQty: (variantId: number, qty: number | null) => void;
  onGroupQty: (key: string, variantId: number, qty: number | null) => void;
  onToggle: (key: string) => void;
  onRemove: (key: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex gap-3 border-b border-line bg-cream-100 px-4 py-2 text-[11px] tracking-wide text-ink-secondary uppercase">
        <span className="flex-1">{t('warehouse.variant')}</span>
        <span className="w-20 flex-none text-center">{t('warehouse.qty')}</span>
        <span className="w-8 flex-none" />
      </div>

      {entries.map((entry) =>
        entry.kind === 'row' ? (
          <div
            key={entry.key}
            className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0"
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <ColorDot hex={entry.variant.color?.hex ?? null} />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-sm font-medium">
                  {variantText(entry.variant)}
                </span>
                <span className="font-mono text-xs text-ink-tertiary">
                  {entry.variant.sku}
                </span>
              </span>
            </span>
            <QtyBox
              value={entry.qty}
              onChange={(v) => onQty(entry.variant.id, v)}
              aria={variantText(entry.variant)}
            />
            <RemoveButton
              title={t('warehouse.removeLine')}
              onClick={() => onRemove(entry.key)}
            />
          </div>
        ) : (
          <div key={entry.key} className="border-b border-line last:border-0">
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {label(entry.product)}
              </span>
              <span className="flex flex-none items-center gap-2.5">
                <Button
                  type="link"
                  size="small"
                  onClick={() => onToggle(entry.key)}
                >
                  {t(
                    entry.expanded ? 'warehouse.collapse' : 'warehouse.expand',
                  )}
                </Button>
                <RemoveButton
                  title={t('warehouse.removeGroup')}
                  onClick={() => onRemove(entry.key)}
                />
              </span>
            </div>

            {entry.expanded && (
              <div className="border-t border-line">
                <VariantGrid
                  groupKey={entry.key}
                  variants={entry.variants}
                  quantities={entry.quantities}
                  onQty={(variantId, qty) =>
                    onGroupQty(entry.key, variantId, qty)
                  }
                />
              </div>
            )}
          </div>
        ),
      )}
    </div>
  );
}

function QtyBox({
  value,
  onChange,
  aria,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  aria: string;
}) {
  return (
    <input
      className="w-20 h-8 flex-none rounded-lg border border-line-strong text-center tabular-nums u-focus"
      inputMode="numeric"
      aria-label={aria}
      value={value ?? ''}
      placeholder="0"
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '');
        onChange(digits === '' ? null : Number(digits));
      }}
    />
  );
}

function RemoveButton({
  title,
  onClick,
}: {
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-line text-ink-tertiary u-focus transition-colors hover:bg-olive-50 hover:text-olive-800"
    >
      <Icons.close size={16} />
    </button>
  );
}
