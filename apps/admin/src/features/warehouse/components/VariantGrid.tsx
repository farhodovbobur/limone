import { InputNumber } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorDot } from '../../../shared/components/ColorDot';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import {
  blockNonDigits,
  groupThousands,
  parseGrouped,
} from '../../../shared/numberInput';
import type { ProductVariant } from '../../catalog/api/productsApi';

const cellId = (groupKey: string, variantId: number) =>
  `qty-${groupKey}-${variantId}`;

export function VariantGrid({
  groupKey,
  variants,
  quantities,
  onQty,
}: {
  groupKey: string;
  variants: ProductVariant[];
  quantities: Record<number, number | null>;
  onQty: (variantId: number, qty: number | null) => void;
}) {
  const { t } = useTranslation();
  const label = useDisplayName();

  const { sizes, rows } = useMemo(() => {
    const sizeMap = new Map<
      number,
      { id: number; name: string; order: number }
    >();
    const rowMap = new Map<
      string,
      {
        key: string;
        name: string;
        hexes: (string | null)[];
        bySize: Map<number, ProductVariant>;
      }
    >();

    for (const v of variants) {
      if (v.size && !sizeMap.has(v.size.id)) {
        sizeMap.set(v.size.id, {
          id: v.size.id,
          name: label(v.size),
          order: v.size.sortOrder ?? 0,
        });
      }
      const key = `${v.colorId}:${v.color2Id ?? ''}`;
      if (!rowMap.has(key)) {
        rowMap.set(key, {
          key,
          name: [v.color && label(v.color), v.color2 && label(v.color2)]
            .filter(Boolean)
            .join(' + '),
          hexes: [v.color?.hex ?? null, v.color2?.hex ?? null],
          bySize: new Map(),
        });
      }
      if (v.sizeId) rowMap.get(key)!.bySize.set(v.sizeId, v);
    }

    return {
      sizes: [...sizeMap.values()].sort((a, b) => a.order - b.order),
      rows: [...rowMap.values()],
    };
  }, [variants, label]);

  const move = (
    rowIndex: number,
    colIndex: number,
    dRow: number,
    dCol: number,
  ) => {
    const r = rows[rowIndex + dRow];
    const s = sizes[colIndex + dCol];
    if (!r || !s) return;
    const target = r.bySize.get(s.id);
    if (!target) return;
    document.getElementById(cellId(groupKey, target.id))?.focus();
  };

  const columns = {
    gridTemplateColumns: `minmax(7rem, 1.6fr) repeat(${sizes.length}, minmax(4rem, 1fr)) 3.5rem`,
  };

  return (
    <div className="overflow-x-auto p-4">
      <div className="grid items-center gap-2" style={columns}>
        <span />
        {sizes.map((s) => (
          <span
            key={s.id}
            className="text-center text-xs font-medium text-ink-secondary"
          >
            {s.name}
          </span>
        ))}
        <span className="text-center text-[11px] tracking-wide text-ink-tertiary uppercase">
          {t('warehouse.rowTotal')}
        </span>
      </div>

      {rows.map((row, ri) => {
        const total = [...row.bySize.values()].reduce(
          (sum, v) => sum + (quantities[v.id] ?? 0),
          0,
        );
        return (
          <div
            key={row.key}
            className="mt-2 grid items-center gap-2"
            style={columns}
          >
            <span className="flex min-w-0 items-center gap-2 text-[13px]">
              <ColorDot hex={row.hexes[0]} hex2={row.hexes[1]} />
              <span className="truncate">{row.name}</span>
            </span>

            {sizes.map((s, ci) => {
              const variant = row.bySize.get(s.id);
              if (!variant) {
                return (
                  <span
                    key={s.id}
                    aria-hidden
                    className="flex h-9 items-center justify-center rounded-lg bg-surface-subtle text-line-strong"
                  >
                    —
                  </span>
                );
              }
              return (
                <InputNumber
                  key={s.id}
                  id={cellId(groupKey, variant.id)}
                  formatter={groupThousands}
                  parser={parseGrouped}
                  className="w-full"
                  min={0}
                  controls={false}
                  keyboard={false}
                  value={quantities[variant.id] ?? null}
                  placeholder="0"
                  aria-label={`${row.name} ${s.name}`}
                  onChange={(v) => onQty(variant.id, v)}
                  onKeyDown={(e) => {
                    blockNonDigits(e);
                    if (e.defaultPrevented) return;
                    const step: Record<string, [number, number]> = {
                      ArrowDown: [1, 0],
                      ArrowUp: [-1, 0],
                    };
                    const d = step[e.key];
                    if (!d) return;
                    e.preventDefault();
                    move(ri, ci, d[0], d[1]);
                  }}
                />
              );
            })}

            <span className="text-center text-[13px] text-ink-secondary tabular-nums">
              {total || ''}
            </span>
          </div>
        );
      })}
    </div>
  );
}
