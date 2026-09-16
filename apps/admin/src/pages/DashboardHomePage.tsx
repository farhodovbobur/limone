import { Button, Skeleton } from 'antd';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useAuthStore } from '../features/auth/store/authStore';
import { StatTile } from '../features/dashboard/components/StatTile';
import { useWarehouseSummary } from '../features/dashboard/useWarehouseSummary';
import { useRecentMovements } from '../features/dashboard/useRecentMovements';
import { Breadcrumbs } from '../layouts/Breadcrumbs';
import { canAccess } from '../shared/access';
import { ColorDot } from '../shared/components/ColorDot';
import { DataCard, ErrorState } from '../shared/components/DataStates';
import { Hangtag } from '../shared/components/Hangtag';
import { showDate } from '../shared/dates';
import { money } from '../shared/i18n/money';
import { useVariantLabel } from '../shared/i18n/useVariantLabel';
import { Icons } from '../shared/icons';

export function DashboardHomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const variantText = useVariantLabel();
  const user = useAuthStore((s) => s.user);
  const role = user?.role;

  const seesStock = canAccess('warehouse', role);
  const seesPrices = canAccess('prices', role);

  const { summary, isPending, isError, refetch } = useWarehouseSummary(
    seesStock,
    seesPrices,
  );
  const recent = useRecentMovements(seesStock);

  return (
    <div className="mx-auto flex max-w-265 flex-col gap-5">
      <div>
        <Breadcrumbs className="mb-3" />
        <h2 className="m-0 text-xl font-medium">
          {t('dashboard.greeting', { name: user?.firstName ?? '' })}
        </h2>
      </div>

      {seesStock && isError && (
        <DataCard>
          <ErrorState onRetry={refetch} />
        </DataCard>
      )}

      {seesStock && !isError && (
        <>
          <div className="flex flex-wrap gap-4">
            <StatTile
              label={t('dashboard.pieces')}
              value={summary ? money(summary.pieces, 0) : '—'}
              note={t('dashboard.piecesSub', { count: summary?.stocked ?? 0 })}
              loading={isPending}
            />
            {seesPrices && (
              <StatTile
                label={t('dashboard.value')}
                value={summary ? money(summary.valueUzs, 0) : '—'}
                note={
                  summary && summary.unvalued > 0
                    ? t('dashboard.valueUnvalued', { count: summary.unvalued })
                    : t('dashboard.valueSub')
                }
                loading={isPending}
              />
            )}
          </div>

          {summary?.truncated && (
            <p className="m-0 text-[13px] text-ink-tertiary">
              {t('dashboard.truncated')}
            </p>
          )}

          <div className="flex flex-wrap gap-5">
            <div className="min-w-70 flex-1">
              <DataCard>
                <Panel
                  title={t('dashboard.lowTitle')}
                  sub={t('dashboard.lowSub')}
                  cta={t('nav.stock')}
                  onCta={() => void navigate('/warehouse')}
                >
                  {isPending ? (
                    <Skeleton active paragraph={{ rows: 4 }} />
                  ) : !summary?.lowest.length ? (
                    <Empty text={t('dashboard.lowEmpty')} />
                  ) : (
                    <ul className="m-0 flex list-none flex-col p-0">
                      {summary.lowest.map((row) => (
                        <li
                          key={row.id}
                          className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <ColorDot hex={row.variant.color?.hex ?? null} />
                            <span className="truncate text-[13px]">
                              {variantText(row.variant)}
                            </span>
                          </span>
                          <span
                            className={`flex-none text-[13px] font-medium tabular-nums ${
                              row.qty === 0 ? 'text-danger' : ''
                            }`}
                          >
                            {row.qty}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </DataCard>
            </div>

            <div className="min-w-70 flex-1">
              <DataCard>
                <Panel
                  title={t('dashboard.recentTitle')}
                  sub={t('dashboard.recentSub')}
                  cta={t('nav.movements')}
                  onCta={() => void navigate('/warehouse/movements')}
                >
                  {recent.isPending ? (
                    <Skeleton active paragraph={{ rows: 4 }} />
                  ) : !recent.rows.length ? (
                    <Empty text={t('dashboard.recentEmpty')} />
                  ) : (
                    <ul className="m-0 flex list-none flex-col p-0">
                      {recent.rows.map((row) => (
                        <li
                          key={row.id}
                          className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0"
                        >
                          <span className="flex min-w-0 flex-col leading-tight">
                            <span className="font-mono text-[13px]">
                              {row.document.number}
                            </span>
                            <span className="text-xs text-ink-tertiary tabular-nums">
                              {showDate(row.document.date)}
                            </span>
                          </span>
                          <span className="flex flex-none items-center gap-2">
                            <Hangtag variant="neutral">
                              {t(`warehouse.docType.${row.document.type}`)}
                            </Hangtag>
                            <span
                              className={`w-12 text-right text-[13px] font-medium tabular-nums ${
                                row.qty < 0 ? 'text-danger' : 'text-success'
                              }`}
                            >
                              {row.qty > 0 ? `+${row.qty}` : row.qty}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </DataCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Panel({
  title,
  sub,
  cta,
  onCta,
  children,
}: {
  title: string;
  sub: string;
  cta: string;
  onCta: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-base font-medium">{title}</h3>
          <p className="mt-0.5 mb-0 text-[13px] text-ink-secondary">{sub}</p>
        </div>
        <Button
          size="small"
          icon={<Icons.caretRight size={14} />}
          iconPlacement="end"
          onClick={onCta}
        >
          {cta}
        </Button>
      </div>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="m-0 py-6 text-center text-[13px] text-ink-tertiary">{text}</p>
  );
}
