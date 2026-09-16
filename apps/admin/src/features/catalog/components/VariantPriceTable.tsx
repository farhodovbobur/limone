import { computeMarkup } from '@contract/pricing/markup';
import { round2 } from '@contract/shared/money';
import { Alert, Button, InputNumber, Select } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorDot } from '../../../shared/components/ColorDot';
import { money } from '../../../shared/i18n/money';
import {
  blockNonDigits,
  groupThousands,
  parseGrouped,
} from '../../../shared/numberInput';
import { Currency } from '../../prices/api/pricesApi';
import type { DraftVariant, PriceDraft } from '../newProduct';
import { Labeled } from '../../../shared/components/Labeled';

export interface PricedRow extends DraftVariant {
  sizeName: string;
  sku: string;
}

export interface PriceGroup {
  key: string;
  colors: string;
  hexes: (string | null)[];
  rows: PricedRow[];
}

export function VariantPriceTable({
  groups,
  prices,
  halfPriced,
  currency,
  onPrice,
  onCurrency,
  onBulk,
}: {
  groups: PriceGroup[];
  prices: Record<string, PriceDraft>;
  halfPriced: string[];
  currency: Currency;
  onPrice: (key: string, next: PriceDraft) => void;
  onCurrency: (next: Currency) => void;
  onBulk: (value: PriceDraft) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      <BulkBar currency={currency} onCurrency={onCurrency} onApply={onBulk} />

      <div className="overflow-hidden rounded-xl border border-line">
        <div className="hidden gap-3 border-b border-line bg-cream-100 px-4 py-2 text-[11px] tracking-wide text-ink-secondary uppercase md:flex">
          <span className="flex-1">{t('prices.variant')}</span>
          <span className="w-32 flex-none text-right">{t('prices.cost')}</span>
          <span className="w-20 flex-none text-right">
            {t('prices.markup')}
          </span>
          <span className="w-32 flex-none text-right">{t('prices.price')}</span>
        </div>

        {groups.map((group, gi) => (
          <div key={group.key}>
            <div
              className={`flex items-center gap-2 bg-cream-100/60 px-4 py-2 ${
                gi > 0 ? 'border-t border-line' : ''
              }`}
            >
              <ColorDot hex={group.hexes[0]} hex2={group.hexes[1]} />
              <span className="truncate text-[13px] font-medium">
                {t('newProduct.groupSummary', {
                  colors: group.colors,
                  count: group.rows.length,
                })}
              </span>
            </div>

            {group.rows.map((row) => {
              const draft = prices[row.key] ?? { cost: null, price: null };
              const missing = (v: number | null) =>
                halfPriced.includes(row.key) && v === null
                  ? 'error'
                  : undefined;
              const markup =
                draft.cost !== null && draft.price !== null
                  ? computeMarkup(draft.price, draft.cost).percent
                  : null;
              return (
                <div
                  key={row.key}
                  className="flex flex-col gap-2 border-t border-line px-4 py-2.5 md:flex-row md:items-center md:gap-3 md:py-2"
                >
                  <span className="flex min-w-0 flex-1 flex-col leading-tight md:pl-6">
                    <span className="truncate text-[13.5px]">
                      {row.sizeName}
                    </span>
                    <span className="truncate font-mono text-[11.5px] text-ink-tertiary">
                      {row.sku}
                    </span>
                  </span>
                  <div className="flex items-center gap-2 md:gap-3">
                    <InputNumber
                      onKeyDown={blockNonDigits}
                      formatter={groupThousands}
                      parser={parseGrouped}
                      className="min-w-0 flex-1 md:w-32 md:flex-none"
                      value={draft.cost}
                      status={missing(draft.cost)}
                      min={0}
                      controls={false}
                      placeholder="0"
                      aria-label={`${row.sizeName} — ${t('prices.cost')}`}
                      onChange={(v) => onPrice(row.key, { ...draft, cost: v })}
                    />
                    <span className="w-14 flex-none text-right text-[13px] text-ink-secondary tabular-nums md:w-20">
                      {markup === null ? '—' : `${money(markup)}%`}
                    </span>
                    <InputNumber
                      onKeyDown={blockNonDigits}
                      formatter={groupThousands}
                      parser={parseGrouped}
                      className="min-w-0 flex-1 md:w-32 md:flex-none"
                      value={draft.price}
                      status={missing(draft.price)}
                      min={0}
                      controls={false}
                      placeholder="0"
                      aria-label={`${row.sizeName} — ${t('prices.price')}`}
                      onChange={(v) => onPrice(row.key, { ...draft, price: v })}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {halfPriced.length > 0 && (
        <Alert
          type="warning"
          showIcon
          title={t('newProduct.needsBoth', { count: halfPriced.length })}
        />
      )}
    </div>
  );
}

function BulkBar({
  currency,
  onCurrency,
  onApply,
}: {
  currency: Currency;
  onCurrency: (next: Currency) => void;
  onApply: (value: PriceDraft) => void;
}) {
  const { t } = useTranslation();
  const [cost, setCost] = useState<number | null>(null);
  const [markup, setMarkup] = useState<number | null>(null);
  const [price, setPrice] = useState<number | null>(null);

  const setFromMarkup = (next: number | null) => {
    setMarkup(next);
    if (cost !== null && cost > 0 && next !== null) {
      setPrice(round2(cost * (1 + next / 100)));
    }
  };
  const setFromCost = (next: number | null) => {
    setCost(next);
    if (next !== null && next > 0 && markup !== null) {
      setPrice(round2(next * (1 + markup / 100)));
    }
  };

  return (
    <div className="grid grid-cols-2 items-end gap-2.5 md:grid-cols-3 lg:grid-cols-5">
      <Labeled label={t('prices.cost')}>
        <InputNumber
          onKeyDown={blockNonDigits}
          formatter={groupThousands}
          parser={parseGrouped}
          className="w-full"
          value={cost}
          min={0}
          controls={false}
          placeholder="0"
          onChange={setFromCost}
        />
      </Labeled>
      <Labeled label={t('newProduct.markupPct')}>
        <InputNumber
          onKeyDown={blockNonDigits}
          formatter={groupThousands}
          parser={parseGrouped}
          className="w-full"
          value={markup}
          controls={false}
          placeholder="0"
          onChange={setFromMarkup}
        />
      </Labeled>
      <Labeled label={t('prices.price')}>
        <InputNumber
          onKeyDown={blockNonDigits}
          formatter={groupThousands}
          parser={parseGrouped}
          className="w-full"
          value={price}
          min={0}
          controls={false}
          placeholder="0"
          onChange={setPrice}
        />
      </Labeled>
      <Labeled label={t('prices.currency')}>
        <Select
          className="w-full"
          value={currency}
          onChange={onCurrency}
          options={[
            { value: Currency.UZS, label: t('prices.cur.UZS') },
            { value: Currency.USD, label: t('prices.cur.USD') },
          ]}
        />
      </Labeled>
      <Button
        className="col-span-2 enabled:border-olive-200! enabled:bg-olive-100! enabled:text-olive-800! enabled:hover:border-olive-300! enabled:hover:bg-olive-200! md:col-span-1"
        data-action="bulk-apply"
        onClick={() => onApply({ cost, price })}
        disabled={cost === null && price === null}
      >
        {t('newProduct.bulkApply')}
      </Button>
    </div>
  );
}