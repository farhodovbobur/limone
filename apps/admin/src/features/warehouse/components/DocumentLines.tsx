import { skipToken, useQuery } from '@tanstack/react-query';
import { Button, InputNumber, Select } from 'antd';
import { Controller, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ColorDot } from '../../../shared/components/ColorDot';
import { Icons } from '../../../shared/icons';
import { qk } from '../../../shared/api/queryKeys';
import type { ProductVariant } from '../../catalog/api/productsApi';
import { balancesApi } from '../api/warehouseApi';
import type { DocumentFormValues } from '../schemas/document-form.schema';
import type { DocumentKind } from './DocumentForm';
import { ScanBox } from './ScanBox';
import {
  blockNonDigits,
  groupThousands,
  parseGrouped,
} from '../../../shared/numberInput';

export function DocumentLines({
  kind,
  control,
  fields,
  onRemove,
  onAdd,
  onScan,
  variants,
  loadingVariants,
  label,
  disabled,
}: {
  kind: DocumentKind;
  control: Control<DocumentFormValues>;
  fields: { id: string }[];
  onRemove: (index: number) => void;
  onAdd: () => void;
  onScan: (variant: ProductVariant) => void;
  variants: ProductVariant[];
  loadingVariants: boolean;
  label: (variant: ProductVariant) => string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();

  const options = variants.map((v) => ({
    value: v.id,
    label: `${label(v)} · ${v.sku}`,
    hex: v.color?.hex ?? null,
  }));

  return (
    <>
      <hr className="my-5 border-0 border-t border-line" />

      <div className="mb-4">
        <h3 className="mt-0 mb-3 text-base font-medium">
          {t('warehouse.linesTitle')}
        </h3>
        {!disabled && <ScanBox onResolved={onScan} />}
      </div>

      <div className="mb-1 hidden gap-2 px-0.5 text-xs text-ink-tertiary sm:flex">
        <span className="min-w-55 flex-1">{t('warehouse.variant')}</span>
        <span className="w-32">{t(`warehouse.kind.${kind}.qty`)}</span>
        {kind === 'issue' && (
          <span className="w-28">{t('warehouse.onShelfHead')}</span>
        )}
        {!disabled && <span className="w-8" />}
      </div>

      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {fields.map((field, index) => (
          <li key={field.id} className="flex flex-wrap items-start gap-2">
            <Controller
              control={control}
              name={`lines.${index}.variantId`}
              render={({ field: pick, fieldState }) => (
                <div className="min-w-55 flex-1">
                  <Select
                    {...pick}
                    value={pick.value ?? undefined}
                    onChange={(v: number | undefined) =>
                      pick.onChange(v ?? null)
                    }
                    className="w-full !h-8"
                    showSearch={{ optionFilterProp: 'label' }}
                    disabled={disabled}
                    status={fieldState.error ? 'error' : undefined}
                    loading={loadingVariants}
                    placeholder={t('warehouse.pickVariant')}
                    options={options}
                    optionRender={(option) => (
                      <span className="flex items-center gap-2">
                        <ColorDot hex={option.data.hex} />
                        {option.data.label}
                      </span>
                    )}
                  />
                  {fieldState.error && (
                    <p className="mt-1 mb-0 text-[13px] text-danger">
                      {t(fieldState.error.message ?? 'form.vRequired')}
                    </p>
                  )}
                </div>
              )}
            />

            <Controller
              control={control}
              name={`lines.${index}.qty`}
              render={({ field: qty, fieldState }) => (
                <div className="w-32">
                  <InputNumber
                    onKeyDown={blockNonDigits}
                    formatter={groupThousands}
                    parser={parseGrouped}
                    {...qty}
                    className="w-full !h-8"
                    min={kind === 'count' ? 0 : 1}
                    disabled={disabled}
                    status={fieldState.error ? 'error' : undefined}
                    placeholder={t(`warehouse.kind.${kind}.qty`)}
                    aria-label={t(`warehouse.kind.${kind}.qty`)}
                  />
                  {fieldState.error && (
                    <p className="mt-1 mb-0 text-[13px] text-danger">
                      {t(fieldState.error.message ?? 'form.vRequired')}
                    </p>
                  )}
                </div>
              )}
            />

            {kind === 'issue' && <OnShelf control={control} index={index} />}

            {!disabled && (
              <button
                type="button"
                title={t('warehouse.removeLine')}
                onClick={() => onRemove(index)}
                disabled={fields.length === 1}
                className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg text-ink-secondary u-focus transition-colors enabled:hover:bg-olive-100 enabled:hover:text-olive-800 enabled:active:bg-olive-200 disabled:opacity-35"
              >
                <Icons.close size={17} />
              </button>
            )}
          </li>
        ))}
      </ol>

      {!disabled && (
        <Button
          className="mt-3"
          icon={<Icons.plus size={16} />}
          onClick={onAdd}
          disabled={fields.length >= 500}
        >
          {t('warehouse.addLine')}
        </Button>
      )}
    </>
  );
}

function OnShelf({
  control,
  index,
}: {
  control: Control<DocumentFormValues>;
  index: number;
}) {
  const { t } = useTranslation();
  const variantId = useWatch({ control, name: `lines.${index}.variantId` });
  const qty = useWatch({ control, name: `lines.${index}.qty` });

  const balance = useQuery({
    queryKey: qk.balance(variantId ?? 0),
    queryFn: variantId === null ? skipToken : () => balancesApi.of(variantId),
  });

  if (variantId === null || balance.data === undefined) {
    return <span className="w-28" />;
  }

  const have = balance.data.qty;
  const over = (qty ?? 0) > have;
  return (
    <span
      className={`w-28 pt-1.5 text-[13px] tabular-nums ${
        over ? 'text-danger' : 'text-ink-tertiary'
      }`}
    >
      {t('warehouse.onShelf', { qty: have })}
    </span>
  );
}
