import { useQuery } from '@tanstack/react-query';
import { Drawer, Skeleton } from 'antd';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState } from '../../../shared/components/DataStates';
import { showDate } from '../../../shared/dates';
import { money } from '../../../shared/i18n/money';
import { useVariantLabel } from '../../../shared/i18n/useVariantLabel';
import { marginPercent } from '../margin';
import type { ProductVariant } from '../../catalog/api/productsApi';
import { Currency, pricesApi } from '../api/pricesApi';
import { qk } from '../../../shared/api/queryKeys';

export function PriceHistoryDrawer({
  variant,
  onClose,
}: {
  variant: ProductVariant;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const variantText = useVariantLabel();

  const history = useQuery({
    queryKey: qk.priceHistory(variant.id),
    queryFn: () => pricesApi.history(variant.id),
  });

  return (
    <Drawer
      open
      onClose={onClose}
      size={480}
      title={
        <div>
          <div className="text-lg font-medium">{t('prices.historyTitle')}</div>
          <div className="mt-0.5 text-[13px] font-normal text-ink-secondary">
            {variantText(variant)} · {variant.sku}
          </div>
        </div>
      }
    >
      {history.isPending ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : history.isError ? (
        <ErrorState onRetry={() => void history.refetch()} />
      ) : history.data.length === 0 ? (
        <EmptyState
          title={t('prices.historyEmptyTitle')}
          body={t('prices.historyEmptyBody')}
        />
      ) : (
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {history.data.map((row) => (
            <li
              key={row.id}
              className="rounded-xl border border-line px-4 py-3"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-medium tabular-nums">
                  {showDate(row.date)}
                </span>
                <span className="font-medium tabular-nums">
                  {money(row.price)}
                  <span className="ml-1 text-[13px] text-ink-tertiary">
                    {t(`prices.cur.${row.currency}`)}
                  </span>
                </span>
              </div>
              <div className="mt-1 text-[13px] text-ink-secondary tabular-nums">
                {t('prices.cost')}: {money(row.cost)}
                {row.markupPercent !== null && (
                  <>
                    {' · '}
                    {t('prices.markup')}: {money(row.markupPercent)}%{' · '}
                    {t('prices.margin')}:{' '}
                    {money(
                      marginPercent(Number(row.price), Number(row.cost)) ?? 0,
                    )}
                    %
                  </>
                )}
              </div>
              {row.currency === Currency.USD && row.rate === null && (
                <div className="mt-1 text-[13px] text-ink-tertiary">
                  {t('prices.rateMissing')}
                </div>
              )}
              {row.note && (
                <p className="mt-1.5 mb-0 text-[13px] text-ink-tertiary">
                  {row.note}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </Drawer>
  );
}
