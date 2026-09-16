import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Input, Switch, Tag } from 'antd';
import { AxiosError } from 'axios';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { qk } from '../../../shared/api/queryKeys';
import { ColorDot } from '../../../shared/components/ColorDot';
import { Hangtag } from '../../../shared/components/Hangtag';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import { variantsApi, type ProductVariant } from '../api/productsApi';

export interface ExistingGroup {
  key: string;
  color: ProductVariant['color'];
  color2: ProductVariant['color2'];
  rows: ProductVariant[];
}

export function ExistingVariantGroup({
  productId,
  index,
  group,
  mayWrite,
}: {
  productId: number;
  index: number;
  group: ExistingGroup;
  mayWrite: boolean;
}) {
  const { t } = useTranslation();
  const label = useDisplayName();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<number, string>>({});

  const save = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: number;
      input: { sku?: string; isActive?: boolean };
    }) => variantsApi.update(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.variants(productId) });
      message.success(t('products.variantSaved'));
    },
    onError: (err, vars) => {
      const clash = err instanceof AxiosError && err.response?.status === 409;
      message.error(t(clash ? 'products.skuTaken' : 'data.errBody'));
      setDraft((d) => {
        const rest = { ...d };
        delete rest[vars.id];
        return rest;
      });
    },
  });

  const commitSku = (row: ProductVariant) => {
    const next = draft[row.id]?.trim();
    if (next === undefined || next === row.sku) return;
    if (!next) {
      setDraft((d) => ({ ...d, [row.id]: row.sku }));
      return;
    }
    save.mutate({ id: row.id, input: { sku: next } });
  };

  const colours = [group.color, group.color2]
    .filter((c) => c !== null && c !== undefined)
    .map((c) => label(c))
    .join(' + ');

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex items-center gap-3 border-b border-cream-200 bg-cream-100 px-4 py-2.5">
        <span className="text-xs font-medium text-olive-800">
          {t('newProduct.group', { n: index + 1 })}
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <ColorDot hex={group.color?.hex ?? null} hex2={group.color2?.hex} />
          <span className="truncate text-xs text-ink-secondary tabular-nums">
            {t('newProduct.groupSummary', {
              colors: colours,
              count: group.rows.length,
            })}
          </span>
        </span>
        <Tag color="processing" variant="outlined" className="m-0">
          {t('products.inCatalog')}
        </Tag>
      </div>

      {group.rows.map((row, ri) => (
        <div
          key={row.id}
          className={`flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:gap-3 ${
            ri > 0 ? 'border-t border-line' : ''
          }`}
        >
          <span className="w-14 flex-none text-[13.5px]">
            {row.size ? label(row.size) : '—'}
          </span>
          {mayWrite ? (
            <Input
              size="small"
              className="max-w-64 font-mono"
              aria-label={t('products.th.sku')}
              value={draft[row.id] ?? row.sku}
              onChange={(e) =>
                setDraft((d) => ({ ...d, [row.id]: e.target.value }))
              }
              onBlur={() => commitSku(row)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
            />
          ) : (
            <span className="font-mono text-[13px]">{row.sku}</span>
          )}
          <div className="sm:ml-auto">
            {mayWrite ? (
              <Switch
                size="small"
                checked={row.isActive}
                onChange={(checked) =>
                  save.mutate({ id: row.id, input: { isActive: checked } })
                }
              />
            ) : (
              <Hangtag variant={row.isActive ? 'success' : 'neutral'}>
                {t(row.isActive ? 'reference.active' : 'reference.inactive')}
              </Hangtag>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
