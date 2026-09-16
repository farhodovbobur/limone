import { useMutation } from '@tanstack/react-query';
import { Select, type RefSelectProps } from 'antd';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiError } from '../../../shared/api/apiError';
import { ColorDot } from '../../../shared/components/ColorDot';
import { Icons } from '../../../shared/icons';
import {
  variantsApi,
  type ProductVariant,
} from '../../catalog/api/productsApi';
import { scanProblem } from '../scanProblem';

const MAX_RESULTS = 6;

export function ScanSearch({
  variants,
  chosen,
  label,
  onPick,
  onCreate,
  canCreate,
  disabled,
}: {
  variants: ProductVariant[];
  chosen: ReadonlySet<number>;
  label: (variant: ProductVariant) => string;
  onPick: (variant: ProductVariant) => void;
  onCreate: (seed: { name: string; code: string | null }) => void;
  canCreate: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const box = useRef<RefSelectProps>(null);
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return variants
      .filter((v) => `${label(v)} ${v.sku}`.toLowerCase().includes(q))
      .slice(0, MAX_RESULTS);
  }, [query, variants, label]);

  const clear = () => {
    setQuery('');
    setProblem(null);
    box.current?.blur();
  };

  const lookup = useMutation({
    mutationFn: (code: string) => variantsApi.byCode(code),
    onSuccess: (variant) => {
      onPick(variant);
      clear();
    },
    onError: (error, code) => {
      const { status } = apiError(error);
      if (status === 404 && canCreate) {
        onCreate({ name: '', code });
        clear();
        return;
      }
      setProblem(scanProblem(status));
    },
  });

  const options = results.map((v) => {
    const taken = chosen.has(v.id);
    return {
      value: v.id,
      disabled: taken,
      label: (
        <span className="flex items-center justify-between gap-3 py-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <ColorDot hex={v.color?.hex ?? null} hex2={v.color2?.hex ?? null} />
            <span className="flex min-w-0 flex-col leading-tight">
              <span
                className={`truncate text-sm font-medium ${taken ? 'text-ink-tertiary' : ''}`}
              >
                {label(v)}
              </span>
              <span className="font-mono text-xs text-ink-tertiary">
                {v.sku}
              </span>
            </span>
          </span>
          {taken && (
            <span className="flex flex-none items-center gap-1.5 text-xs text-olive-700">
              <Icons.check size={14} />
              {t('warehouse.alreadyAdded')}
            </span>
          )}
        </span>
      ),
    };
  });

  return (
    <div>
      <Select
        ref={box}
        mode="multiple"
        value={[]}
        size="large"
        className="w-full"
        disabled={disabled}
        status={problem ? 'error' : undefined}
        placeholder={t('warehouse.scanOrSearch')}
        suffix={<Icons.search size={17} className="text-ink-tertiary" />}
        showSearch={{
          filterOption: false,
          autoClearSearchValue: false,
          searchValue: query,
          onSearch: (value) => {
            setQuery(value);
            if (problem) setProblem(null);
          },
        }}
        options={options}
        onSelect={(id: number) => {
          const variant = results.find((v) => v.id === id);
          if (variant) onPick(variant);
        }}
        onInputKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          const value = query.trim();
          if (!value || results.length) return;
          e.preventDefault();
          lookup.mutate(value);
        }}
        notFoundContent={null}
        popupRender={(menu) => (
          <>
            {results.length > 0 && menu}
            {canCreate && query.trim() !== '' && (
              <button
                type="button"
                data-action="create-product"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onCreate({ name: query.trim(), code: null })}
                className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-olive-50 ${
                  results.length ? 'border-t border-line' : ''
                }`}
              >
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-sm font-medium text-olive-800">
                    {t('warehouse.createNamed', { name: query.trim() })}
                  </span>
                  <span className="text-xs text-ink-secondary">
                    {t(
                      results.length
                        ? 'warehouse.createAnyway'
                        : 'warehouse.createNotFound',
                    )}
                  </span>
                </span>
              </button>
            )}
          </>
        )}
      />

      <div className="mt-2 flex flex-wrap justify-between gap-3">
        <span className="text-xs text-danger">
          {problem ? t(problem, { code: query.trim() }) : null}
        </span>
        {canCreate && (
          <button
            type="button"
            data-action="add"
            onClick={() => onCreate({ name: query.trim(), code: null })}
            className="text-[13px] font-medium text-olive-700 u-focus"
          >
            {t('warehouse.newProductCta')}
          </button>
        )}
      </div>
    </div>
  );
}
