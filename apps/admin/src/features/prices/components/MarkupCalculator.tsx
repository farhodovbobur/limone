import { computeMarkup } from '@contract/pricing/markup';
import { round2 } from '@contract/shared/money';
import { InputNumber } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { money } from '../../../shared/i18n/money';
import { marginPercent } from '../margin';
import {
  blockNonDigits,
  groupThousands,
  parseGrouped,
} from '../../../shared/numberInput';

type Kind = 'percent' | 'fixed';

export function MarkupCalculator({
  cost,
  price,
  onPrice,
  disabled,
}: {
  cost: number | null;
  price: number | null;
  onPrice: (next: number) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [typing, setTyping] = useState<{
    kind: Kind;
    value: number | null;
  } | null>(null);

  const usable = cost !== null && cost > 0;
  const markup =
    usable && price !== null
      ? computeMarkup(price, cost)
      : { fixed: null, percent: null };

  const shown = (kind: Kind) =>
    typing?.kind === kind ? typing.value : markup[kind];

  const apply = (kind: Kind, value: number | null) => {
    setTyping({ kind, value });
    if (!usable || value === null) return;
    onPrice(
      round2(kind === 'percent' ? cost * (1 + value / 100) : cost + value),
    );
  };

  const box = (kind: Kind, label: string, suffix?: string) => (
    <label className="flex min-w-32 flex-1 flex-col gap-1">
      <span className="text-[13px] text-ink-secondary">{label}</span>
      <InputNumber
        onKeyDown={blockNonDigits}
        formatter={groupThousands}
        parser={parseGrouped}
        className="w-full"
        value={shown(kind)}
        disabled={disabled || !usable}
        onFocus={() => setTyping({ kind, value: markup[kind] })}
        onBlur={() => setTyping(null)}
        onChange={(v) => apply(kind, v)}
        suffix={suffix}
        placeholder="0"
      />
    </label>
  );

  return (
    <div className="mb-6 rounded-xl border border-line bg-surface-subtle px-4 py-3.5">
      <div className="flex flex-wrap gap-3">
        {box('percent', t('prices.percent'), '%')}
        {box('fixed', t('prices.fixed'))}
      </div>
      {usable && price !== null && markup.percent !== null && (
        <p className="mt-2.5 mb-0 text-[13px] text-ink-tertiary">
          {t('prices.calcLine', {
            cost: money(cost),
            percent: money(markup.percent),
            price: money(price),
            margin: money(marginPercent(price, cost) ?? 0),
          })}
        </p>
      )}
    </div>
  );
}
