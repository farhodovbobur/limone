import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, DatePicker, Form, Modal } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { apiError } from '../../../shared/api/apiError';
import { Field, TextField } from '../../../shared/components/Field';
import { contractResolver } from '../../../shared/contractResolver';
import { DISPLAY_DATE, WIRE_DATE, wireToday } from '../../../shared/dates';
import { movementsApi, type Movement } from '../api/warehouseApi';
import {
  undoFormSchema,
  type UndoFormValues,
} from '../schemas/document-form.schema';

export function CorrectionModal({
  movement,
  label,
  onClose,
}: {
  movement: Movement;
  label: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const { control, handleSubmit } = useForm<UndoFormValues>({
    resolver: contractResolver<UndoFormValues>(undoFormSchema),
    defaultValues: { date: wireToday(), note: '' },
  });

  const save = useMutation({
    mutationFn: (v: UndoFormValues) =>
      movementsApi.correct({
        movementId: movement.id,
        date: v.date,
        note: v.note?.trim() || null,
      }),
    onSuccess: (posted) => {
      void queryClient.invalidateQueries({ queryKey: ['balances'] });
      void queryClient.invalidateQueries({ queryKey: ['movements'] });
      message.success(
        t('warehouse.corrected', { number: posted.document.number }),
      );
      onClose();
    },
    onError: (error) => {
      const { status, detail } = apiError(error);
      message.error(
        detail ?? t(status === undefined ? 'data.errBody' : 'data.errRefused'),
      );
    },
  });

  const sign = (qty: number) => (qty > 0 ? `+${qty}` : String(qty));

  return (
    <Modal
      open
      onCancel={onClose}
      onOk={() => void handleSubmit((v) => save.mutate(v))()}
      confirmLoading={save.isPending}
      okText={t('warehouse.correctCta')}
      cancelText={t('form.cancel')}
      title={t('warehouse.correctTitle')}
    >
      <p className="mt-0 mb-4 text-[13px] text-ink-secondary">
        {t('warehouse.correctSub', { number: movement.document.number })}
      </p>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-subtle px-4 py-3">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm tabular-nums">
          <span className="text-ink-secondary">{sign(movement.qty)}</span>
          <span className="mx-2 text-ink-tertiary">→</span>
          <span className="font-medium text-danger">{sign(-movement.qty)}</span>
        </span>
      </div>

      <Form layout="vertical" requiredMark={false}>
        <Field
          control={control}
          name="date"
          label={t('warehouse.date')}
          required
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
        />
      </Form>
    </Modal>
  );
}
