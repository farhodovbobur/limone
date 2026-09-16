import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, DatePicker, Input } from 'antd';
import { AxiosError } from 'axios';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { canWrite } from '../../../shared/access';
import {
  DataCard,
  EmptyState,
  PageHeader,
} from '../../../shared/components/DataStates';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import { useVariantLabel } from '../../../shared/i18n/useVariantLabel';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import { variantsApi } from '../../catalog/api/productsApi';
import { movementsApi } from '../api/warehouseApi';
import {
  addCreated,
  addVariant,
  chosenVariantIds,
  documentLines,
  type OpeningEntry,
} from '../openingEntries';
import { NewProductModal } from '../components/NewProductModal';
import { OpeningEntries } from '../components/OpeningEntries';
import { ScanSearch } from '../components/ScanSearch';
import { Labeled } from '../../../shared/components/Labeled';
import { DISPLAY_DATE, WIRE_DATE, wireToday } from '../../../shared/dates';
import { qk } from '../../../shared/api/queryKeys';

const MAX_LINES = 500;

export function OpeningPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const label = useDisplayName();
  const variantText = useVariantLabel();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('warehouse', role);
  const mayCreate = canWrite('catalog', role);

  const clientRef = useRef(crypto.randomUUID());

  const [date, setDate] = useState(wireToday);
  const [note, setNote] = useState('');
  const [entries, setEntries] = useState<OpeningEntry[]>([]);
  const [draft, setDraft] = useState<{
    name: string;
    code: string | null;
  } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const variants = useQuery({
    queryKey: qk.variants(undefined, false),
    queryFn: () => variantsApi.list(undefined, false),
  });

  const created = entries.filter((e) => e.kind === 'group' && e.isNew).length;
  const lines = documentLines(entries);

  const patchGroup = (
    key: string,
    fn: (q: Record<number, number | null>) => Record<number, number | null>,
  ) =>
    setEntries((es) =>
      es.map((e) =>
        e.kind === 'group' && e.key === key
          ? { ...e, quantities: fn(e.quantities) }
          : e,
      ),
    );

  const post = useMutation({
    mutationFn: () =>
      movementsApi.opening({
        date,
        note: note.trim() || null,
        clientRef: clientRef.current,
        lines,
      }),
    onSuccess: (posted) => {
      void queryClient.invalidateQueries({ queryKey: ['balances'] });
      void queryClient.invalidateQueries({ queryKey: ['movements'] });
      message.success(
        t(posted.replayed ? 'warehouse.replayed' : 'warehouse.posted', {
          number: posted.document.number,
        }),
      );
      void navigate('/warehouse');
    },
    onError: (error) => {
      const response = error instanceof AxiosError ? error.response : undefined;
      if (response?.status === 409) {
        const detail = (response.data as { message?: string } | undefined)
          ?.message;
        message.error(
          `${t('warehouse.conflict')}${detail ? ` — ${detail}` : ''}`,
        );
        return;
      }
      message.error(t('data.errBody'));
    },
  });

  const overCap = lines.length > MAX_LINES;

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader title={t('warehouse.kind.opening.title')} />

      <DataCard>
        <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-3">
          <Labeled label={t('warehouse.date')} required>
            <DatePicker
              className="w-full"
              value={dayjs(date)}
              onChange={(d: Dayjs | null) => d && setDate(d.format(WIRE_DATE))}
              format={DISPLAY_DATE}
              allowClear={false}
              disabled={!mayWrite}
            />
          </Labeled>
          <Labeled className="md:col-span-2" label={t('warehouse.note')}>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              disabled={!mayWrite}
              placeholder={t('warehouse.notePlaceholder')}
            />
          </Labeled>
        </div>

        <div className="border-t border-line px-5 pt-5 pb-2">
          <div className="mb-3 text-[15px] font-medium">
            {t('warehouse.linesTitle')}
          </div>

          {mayWrite && (
            <ScanSearch
              variants={variants.data ?? []}
              chosen={chosenVariantIds(entries)}
              label={variantText}
              canCreate={mayCreate}
              onPick={(v) => setEntries((es) => addVariant(es, v))}
              onCreate={setDraft}
            />
          )}
        </div>

        <div className="px-5 pt-4">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-strong">
              <EmptyState
                title={t('warehouse.openingEmptyTitle')}
                body={t(
                  mayCreate
                    ? 'warehouse.openingEmptyBody'
                    : 'warehouse.openingEmptyBodyReadonly',
                )}
              />
            </div>
          ) : (
            <OpeningEntries
              entries={entries}
              label={label}
              variantText={variantText}
              onQty={(variantId, qty) =>
                setEntries((es) =>
                  es.map((e) =>
                    e.kind === 'row' && e.variant.id === variantId
                      ? { ...e, qty }
                      : e,
                  ),
                )
              }
              onGroupQty={(key, variantId, qty) =>
                patchGroup(key, (q) => ({ ...q, [variantId]: qty }))
              }
              onToggle={(key) =>
                setEntries((es) =>
                  es.map((e) =>
                    e.kind === 'group' && e.key === key
                      ? { ...e, expanded: !e.expanded }
                      : e,
                  ),
                )
              }
              onRemove={(key) =>
                setEntries((es) => es.filter((e) => e.key !== key))
              }
            />
          )}

          {overCap && (
            <Alert
              className="mt-3"
              type="warning"
              showIcon
              title={t('warehouse.overCap', { max: MAX_LINES })}
            />
          )}
        </div>

        {confirming && (
          <div className="mx-5 mt-4 rounded-lg bg-danger-fill px-4 py-3">
            <div className="text-[13px] font-medium text-danger">
              {t(
                created
                  ? 'warehouse.cancelKeepsTitle'
                  : 'warehouse.cancelTitle',
              )}
            </div>
            <p className="mt-1 mb-0 max-w-[70ch] text-[12.5px] text-ink-secondary">
              {t(
                created ? 'warehouse.cancelKeepsBody' : 'warehouse.cancelBody',
                {
                  count: created,
                },
              )}
            </p>
            <div className="mt-3 flex gap-2">
              <Button danger onClick={() => void navigate('/warehouse')}>
                {t('warehouse.cancelYes')}
              </Button>
              <Button onClick={() => setConfirming(false)}>
                {t('warehouse.cancelNo')}
              </Button>
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-cream-200 bg-cream-100 px-5 py-4">
          <Button onClick={() => setConfirming(true)} disabled={post.isPending}>
            {t('form.cancel')}
          </Button>
          {mayWrite && (
            <Button
              type="primary"
              icon={<Icons.check size={16} />}
              loading={post.isPending}
              disabled={lines.length === 0 || overCap}
              onClick={() => post.mutate()}
            >
              {t('warehouse.kind.opening.cta')}
            </Button>
          )}
        </div>
      </DataCard>

      {draft && (
        <NewProductModal
          scannedCode={draft.code}
          initialName={draft.name}
          date={date}
          onClose={() => setDraft(null)}
          onCreated={({ product, variants: made, priced }) => {
            setEntries((es) => addCreated(es, product, made, priced));
            setDraft(null);
            void queryClient.invalidateQueries({
              queryKey: ['variants'],
            });
          }}
        />
      )}
    </div>
  );
}
