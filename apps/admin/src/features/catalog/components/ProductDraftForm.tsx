import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { buildSku } from '@contract/catalog/sku';
import { LOCALES } from '@contract/shared/i18n/locales';
import { App, Button, Collapse, Input, Select, Steps } from 'antd';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Labeled } from '../../../shared/components/Labeled';
import { nameFor } from '../../../shared/i18n/locale';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import {
  useBrands,
  useCategories,
  useColors,
  useSizes,
} from '../api/useReference';
import {
  applyBulk,
  nameOk,
  type DraftVariant,
  type PriceDraft,
  type ProductDraft,
} from '../newProduct';
import { hasCyrillic, suggestCode, transliterate } from '../translit';
import { VariantGroups } from './VariantGroups';
import { VariantPriceTable, type PriceGroup } from './VariantPriceTable';

export const lastStep = (mayPrice: boolean) => (mayPrice ? 1 : 0);

export function ProductDraftForm({
  draft,
  onDraft,
  step,
  onStep,
  mayPrice,
  ready,
  variants,
  halfPriced,
  showExtras,
  banner,
}: {
  draft: ProductDraft;
  onDraft: (next: Partial<ProductDraft>) => void;
  step: number;
  onStep: (next: number) => void;
  mayPrice: boolean;
  ready: boolean;
  variants: DraftVariant[];
  halfPriced: string[];
  showExtras?: boolean;
  banner?: ReactNode;
}) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const label = useDisplayName();

  const sizes = useSizes();
  const colors = useColors();
  const categories = useCategories();
  const brands = useBrands();

  const suggestion = hasCyrillic(draft.name) ? transliterate(draft.name) : null;

  const priceGroups: PriceGroup[] = useMemo(() => {
    const byId = <T extends { id: number }>(
      rows: T[] | undefined,
      id: number,
    ) => rows?.find((r) => r.id === id);

    return draft.groups
      .map((group) => {
        const rows = variants.filter((v) => v.groupKey === group.key);
        if (!rows.length) return null;
        const color = byId(colors.data, rows[0].colorId);
        const color2 =
          rows[0].color2Id === null
            ? undefined
            : byId(colors.data, rows[0].color2Id);
        return {
          key: group.key,
          colors: [color && label(color), color2 && label(color2)]
            .filter(Boolean)
            .join(' + '),
          hexes: [color?.hex ?? null, color2?.hex ?? null],
          rows: rows.map((v) => {
            const size = byId(sizes.data, v.sizeId);
            return {
              ...v,
              sizeName: size ? label(size) : '',
              sku: buildSku({
                productCode: draft.code.trim() || null,
                productName: draft.name.trim(),
                sizeName: size?.name ?? '',
                colorName: color?.name ?? '',
                color2Name: color2?.name ?? null,
              }),
            };
          }),
        };
      })
      .filter((g) => g !== null);
  }, [
    draft.groups,
    variants,
    sizes.data,
    colors.data,
    draft.code,
    draft.name,
    label,
  ]);

  const steps = mayPrice
    ? [{ title: t('newProduct.step1') }, { title: t('newProduct.step2') }]
    : [{ title: t('newProduct.step1') }];

  return (
    <div className="flex flex-col gap-4 py-1">
      {steps.length > 1 && (
        <Steps
          type="navigation"
          size="small"
          responsive={false}
          current={step}
          items={steps}
          onChange={(next) => {
            if (next < step || ready) onStep(next);
          }}
          className="-mx-6! w-[calc(100%+3rem)]! border-b border-line"
        />
      )}

      {banner}

      {step === 0 && (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
            <Labeled
              className="lg:col-span-2"
              label={t('newProduct.name')}
              required
            >
              <Input
                value={draft.name}
                status={draft.name && !nameOk(draft.name) ? 'error' : undefined}
                placeholder={t('newProduct.namePlaceholder')}
                maxLength={catalogFields.productName.maxLength ?? undefined}
                onChange={(e) => onDraft({ name: e.target.value })}
              />
              {suggestion && (
                <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-warning">
                  {t('newProduct.cyrillic')}
                  <Button
                    size="small"
                    onClick={() => onDraft({ name: suggestion })}
                  >
                    {t('newProduct.useLatin', { name: suggestion })}
                  </Button>
                </span>
              )}
            </Labeled>
            <Labeled label={t('products.code')}>
              <Input
                value={draft.code}
                className="font-mono"
                placeholder={suggestCode(draft.name) || 'ITEM-01'}
                maxLength={catalogFields.productCode.maxLength ?? undefined}
                onChange={(e) => onDraft({ code: e.target.value })}
              />
            </Labeled>
            <Labeled label={t('products.category')}>
              <Select
                className="w-full"
                value={draft.categoryId ?? undefined}
                onChange={(v: number | undefined) =>
                  onDraft({ categoryId: v ?? null })
                }
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                loading={categories.isPending}
                placeholder={t('products.pickCategory')}
                options={(categories.data ?? []).map((c) => ({
                  value: c.id,
                  label: label(c),
                }))}
              />
            </Labeled>
            <Labeled label={t('products.brand')}>
              <Select
                className="w-full"
                value={draft.brandId ?? undefined}
                onChange={(v: number | undefined) =>
                  onDraft({ brandId: v ?? null })
                }
                allowClear
                showSearch={{ optionFilterProp: 'label' }}
                loading={brands.isPending}
                placeholder={t('products.pickBrand')}
                options={(brands.data ?? []).map((b) => ({
                  value: b.id,
                  label: label(b),
                }))}
              />
            </Labeled>
          </div>

          {showExtras && <DraftExtras draft={draft} onDraft={onDraft} />}

          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
              <div className="text-sm font-medium">
                {t('newProduct.variants')}
              </div>
              <div className="text-[12.5px] text-ink-secondary tabular-nums">
                {t('newProduct.variantCount', { count: variants.length })}
              </div>
            </div>

            <VariantGroups
              draft={{
                groups: draft.groups,
                onChange: (groups) => onDraft({ groups }),
                sizes: sizes.data ?? [],
                colors: colors.data ?? [],
              }}
            />
          </div>
        </>
      )}

      {step === 1 && (
        <VariantPriceTable
          groups={priceGroups}
          prices={draft.prices}
          currency={draft.currency}
          onCurrency={(currency) => onDraft({ currency })}
          onPrice={(key, next) =>
            onDraft({ prices: { ...draft.prices, [key]: next } })
          }
          halfPriced={halfPriced}
          onBulk={(value: PriceDraft) => {
            const res = applyBulk(
              draft.prices,
              variants,
              value,
              draft.lastBulk,
            );
            onDraft({ prices: res.prices, lastBulk: res.lastBulk });
            if (res.kept > 0) {
              message.info(t('newProduct.bulkKept', { count: res.kept }));
            }
          }}
        />
      )}
    </div>
  );
}

function DraftExtras({
  draft,
  onDraft,
}: {
  draft: ProductDraft;
  onDraft: (next: Partial<ProductDraft>) => void;
}) {
  const { t } = useTranslation();

  return (
    <Collapse
      ghost
      className="-mx-4"
      items={[
        {
          key: 'extras',
          label: (
            <span className="text-[13px] text-ink-secondary">
              {t('products.extras')}
            </span>
          ),
          children: (
            <div className="flex flex-col gap-3">
              <div className="@container">
                <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-3">
                  {LOCALES.map((locale) => (
                    <Labeled key={locale} label={t(`lang.${locale}`)}>
                      <Input
                        value={nameFor(draft.translations, locale, draft.name)}
                        maxLength={100}
                        onChange={(e) =>
                          onDraft({
                            translations: {
                              ...draft.translations,
                              [locale]: e.target.value,
                            },
                          })
                        }
                      />
                    </Labeled>
                  ))}
                </div>
              </div>

              <Labeled label={t('products.notes')}>
                <Input.TextArea
                  value={draft.notes}
                  rows={3}
                  maxLength={2000}
                  showCount
                  onChange={(e) => onDraft({ notes: e.target.value })}
                />
              </Labeled>
            </div>
          ),
        },
      ]}
    />
  );
}
