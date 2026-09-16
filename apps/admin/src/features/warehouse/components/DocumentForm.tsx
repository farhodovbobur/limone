import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Form } from 'antd';
import { AxiosError } from 'axios';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Breadcrumbs } from '../../../layouts/Breadcrumbs';
import { canWrite } from '../../../shared/access';
import { DataCard, PageHeader } from '../../../shared/components/DataStates';
import { Field, TextField } from '../../../shared/components/Field';
import { contractResolver } from '../../../shared/contractResolver';
import { useVariantLabel } from '../../../shared/i18n/useVariantLabel';
import { Icons } from '../../../shared/icons';
import { useAuthStore } from '../../auth/store/authStore';
import {
  variantsApi,
  type ProductVariant,
} from '../../catalog/api/productsApi';
import {
  movementsApi,
  type DocumentHeader,
  type PostedDocument,
} from '../api/warehouseApi';
import {
  countDocumentSchema,
  shelfDocumentSchema,
  type DocumentFormValues,
} from '../schemas/document-form.schema';
import { DocumentLines } from './DocumentLines';
import { DISPLAY_DATE, WIRE_DATE, wireToday } from '../../../shared/dates';
import { qk } from '../../../shared/api/queryKeys';

export type DocumentKind = 'opening' | 'issue' | 'count';

const post = (
  kind: DocumentKind,
  header: DocumentHeader,
  lines: { variantId: number; qty: number }[],
): Promise<PostedDocument | null> => {
  if (kind === 'count') {
    return movementsApi.count({
      ...header,
      lines: lines.map((l) => ({ variantId: l.variantId, countedQty: l.qty })),
    });
  }
  const send = kind === 'opening' ? movementsApi.opening : movementsApi.issue;
  return send({ ...header, lines });
};

export function DocumentForm({ kind }: { kind: DocumentKind }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const variantText = useVariantLabel();
  const role = useAuthStore((s) => s.user?.role);
  const mayWrite = canWrite('warehouse', role);

  const clientRef = useRef(crypto.randomUUID());

  const variants = useQuery({
    queryKey: qk.variants(undefined, kind !== 'opening'),
    queryFn: () => variantsApi.list(undefined, kind !== 'opening'),
  });

  const { control, handleSubmit, getValues, setValue } =
    useForm<DocumentFormValues>({
      resolver: contractResolver<DocumentFormValues>(
        kind === 'count' ? countDocumentSchema : shelfDocumentSchema,
      ),
      defaultValues: {
        date: wireToday(),
        note: '',
        lines: [{ variantId: null, qty: null }],
      },
    });

  const lines = useFieldArray({ control, name: 'lines' });

  const onScan = (variant: ProductVariant) => {
    const current = getValues('lines');
    const at = current.findIndex((l) => l.variantId === variant.id);
    if (at >= 0) {
      setValue(`lines.${at}.qty`, (current[at].qty ?? 0) + 1, {
        shouldValidate: true,
      });
      return;
    }
    const blank = current.findIndex((l) => l.variantId === null);
    if (blank >= 0) {
      setValue(`lines.${blank}.variantId`, variant.id);
      setValue(`lines.${blank}.qty`, 1, { shouldValidate: true });
      return;
    }
    lines.append({ variantId: variant.id, qty: 1 });
  };

  const save = useMutation({
    mutationFn: (v: DocumentFormValues) =>
      post(
        kind,
        {
          date: v.date,
          note: v.note?.trim() || null,
          clientRef: clientRef.current,
        },
        v.lines.map((l) => ({ variantId: l.variantId!, qty: l.qty! })),
      ),
    onSuccess: (posted) => {
      void queryClient.invalidateQueries({ queryKey: ['balances'] });
      void queryClient.invalidateQueries({ queryKey: ['movements'] });
      if (posted === null) {
        message.success(t('warehouse.countAgreed'));
      } else {
        message.success(
          t(posted.replayed ? 'warehouse.replayed' : 'warehouse.posted', {
            number: posted.document.number,
          }),
        );
      }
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

  const submit = () => void handleSubmit((v) => save.mutate(v))();

  return (
    <div>
      <Breadcrumbs className="mb-3" />
      <PageHeader title={t(`warehouse.kind.${kind}.title`)} />
      <p className="-mt-3 mb-5 text-[13px] text-ink-secondary">
        {t(`warehouse.kind.${kind}.sub`)}
      </p>

      <DataCard>
        <Form
          layout="vertical"
          requiredMark={false}
          className="p-5"
          onSubmitCapture={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="flex flex-wrap gap-x-4">
            <Field
              control={control}
              name="date"
              label={t('warehouse.date')}
              required
              className="min-w-40 flex-1"
            >
              {(field) => (
                <DatePicker
                  className="w-full"
                  value={field.value ? dayjs(field.value) : null}
                  onChange={(d: Dayjs | null) =>
                    field.onChange(d ? d.format(WIRE_DATE) : '')
                  }
                  format={DISPLAY_DATE}
                  allowClear={false}
                />
              )}
            </Field>
            <TextField
              control={control}
              name="note"
              label={t('warehouse.note')}
              maxLength={500}
              className="min-w-60 flex-2"
            />
          </div>

          <DocumentLines
            kind={kind}
            control={control}
            fields={lines.fields}
            onRemove={lines.remove}
            onAdd={() => lines.append({ variantId: null, qty: null })}
            onScan={onScan}
            variants={variants.data ?? []}
            loadingVariants={variants.isPending}
            label={variantText}
            disabled={!mayWrite}
          />

          {mayWrite && (
            <div className="mt-6 flex justify-end gap-2.5">
              <Button onClick={() => void navigate('/warehouse')}>
                {t('form.cancel')}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={save.isPending}
                icon={<Icons.check size={16} />}
              >
                {t(`warehouse.kind.${kind}.cta`)}
              </Button>
            </div>
          )}
        </Form>
      </DataCard>
    </div>
  );
}
