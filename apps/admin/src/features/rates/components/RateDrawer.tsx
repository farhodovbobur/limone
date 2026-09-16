import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Drawer, Form, InputNumber } from 'antd';
import { AxiosError } from 'axios';
import dayjs, { type Dayjs } from 'dayjs';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field } from '../../../shared/components/Field';
import { contractResolver } from '../../../shared/contractResolver';
import {
  DISPLAY_DATE,
  showDate,
  WIRE_DATE,
  wireToday,
} from '../../../shared/dates';
import {
  blockNonDigits,
  groupThousands,
  parseGrouped,
} from '../../../shared/numberInput';
import { ratesApi, type ExchangeRate } from '../api/ratesApi';
import {
  rateFormSchema,
  type RateFormValues,
} from '../schemas/rate-form.schema';

export function RateDrawer({
  rate,
  onClose,
}: {
  rate?: ExchangeRate;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const isEdit = rate !== undefined;

  const { control, handleSubmit } = useForm<RateFormValues>({
    resolver: contractResolver<RateFormValues>(rateFormSchema),
    defaultValues: rate
      ? { date: rate.date, rate: Number(rate.rate) }
      : { date: wireToday(), rate: null },
  });

  const save = useMutation({
    mutationFn: (values: RateFormValues) =>
      isEdit
        ? ratesApi.update(rate.id, { rate: values.rate! })
        : ratesApi.create({ date: values.date, rate: values.rate! }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['rates'] });
      message.success(
        t(isEdit ? 'rates.saved' : 'rates.created', {
          date: showDate(saved.date),
        }),
      );
      onClose();
    },
    onError: (err) => {
      const taken = err instanceof AxiosError && err.response?.status === 409;
      message.error(t(taken ? 'rates.taken' : 'data.errBody'));
    },
  });

  const submit = () => void handleSubmit((v) => save.mutate(v))();

  return (
    <Drawer
      open
      onClose={onClose}
      size={480}
      title={
        <div>
          <div className="text-lg font-medium">
            {t(isEdit ? 'rates.editRate' : 'rates.add')}
          </div>
          {isEdit && (
            <div className="mt-0.5 text-[13px] font-normal text-ink-secondary">
              {t('rates.editSub')}
            </div>
          )}
        </div>
      }
      footer={
        <div className="flex justify-end gap-2.5">
          <Button onClick={onClose}>{t('form.cancel')}</Button>
          <Button
            type="primary"
            data-action="submit"
            loading={save.isPending}
            onClick={submit}
          >
            {t(isEdit ? 'form.save' : 'form.create')}
          </Button>
        </div>
      }
    >
      <Form
        layout="vertical"
        requiredMark={false}
        onSubmitCapture={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field control={control} name="date" label={t('rates.date')} required>
          {(field) => (
            <DatePicker
              className="w-full"
              disabled={isEdit}
              value={field.value ? dayjs(field.value) : null}
              onChange={(d: Dayjs | null) =>
                field.onChange(d ? d.format(WIRE_DATE) : '')
              }
              format={DISPLAY_DATE}
              allowClear={false}
            />
          )}
        </Field>

        <Field control={control} name="rate" label={t('rates.rate')} required>
          {(field) => (
            <InputNumber
              onKeyDown={blockNonDigits}
              formatter={groupThousands}
              parser={parseGrouped}
              {...field}
              className="w-full"
              min={0}
              step={50}
              stringMode={false}
            />
          )}
        </Field>
      </Form>
    </Drawer>
  );
}
