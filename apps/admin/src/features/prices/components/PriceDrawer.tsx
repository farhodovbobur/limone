import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  App,
  Button,
  DatePicker,
  Drawer,
  Form,
  InputNumber,
  Select,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field, TextField } from '../../../shared/components/Field';
import { contractResolver } from '../../../shared/contractResolver';
import { money } from '../../../shared/i18n/money';
import { useVariantLabel } from '../../../shared/i18n/useVariantLabel';
import { pricesApi, Currency, type PriceListRow } from '../api/pricesApi';
import {
  priceFormSchema,
  type PriceFormValues,
} from '../schemas/price-form.schema';
import { MarkupCalculator } from './MarkupCalculator';
import {
  blockNonDigits,
  groupThousands,
  parseGrouped,
} from '../../../shared/numberInput';
import { DISPLAY_DATE, showDate, WIRE_DATE } from '../../../shared/dates';
import { qk } from '../../../shared/api/queryKeys';

export function PriceDrawer({
  rows,
  variantId,
  date,
  onClose,
}: {
  rows: PriceListRow[];
  variantId?: number;
  date: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const variantText = useVariantLabel();

  const opened = rows.find((r) => r.variant.id === variantId);

  const { control, handleSubmit, setValue } = useForm<PriceFormValues>({
    resolver: contractResolver<PriceFormValues>(priceFormSchema),
    defaultValues: {
      variantId: variantId ?? null,
      date,
      currency: opened?.price?.currency ?? Currency.UZS,
      cost: opened?.price ? Number(opened.price.cost) : null,
      price: opened?.price ? Number(opened.price.price) : null,
      note: '',
    },
  });

  const cost = useWatch({ control, name: 'cost' });
  const price = useWatch({ control, name: 'price' });

  const save = useMutation({
    mutationFn: (v: PriceFormValues) =>
      pricesApi.create({
        variantId: v.variantId!,
        currency: v.currency,
        date: v.date,
        cost: v.cost!,
        price: v.price!,
        note: v.note?.trim() || null,
      }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['prices'] });
      void queryClient.invalidateQueries({
        queryKey: qk.priceHistory(saved.variantId),
      });
      message.success(
        t('prices.created', {
          price: money(saved.price),
          date: showDate(saved.date),
        }),
      );
      onClose();
    },
    onError: () => {
      message.error(t('data.errBody'));
    },
  });

  const options = rows.map((r) => ({
    value: r.variant.id,
    label: `${variantText(r.variant)} · ${r.variant.sku}`,
  }));

  const submit = () => void handleSubmit((v) => save.mutate(v))();

  return (
    <Drawer
      open
      onClose={onClose}
      size={480}
      title={<div className="text-lg font-medium">{t('prices.addTitle')}</div>}
      footer={
        <div className="flex justify-end gap-2.5">
          <Button onClick={onClose}>{t('form.cancel')}</Button>
          <Button type="primary" loading={save.isPending} onClick={submit}>
            {t('form.create')}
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
        <Field
          control={control}
          name="variantId"
          label={t('prices.variant')}
          required
        >
          {(field) => (
            <Select
              {...field}
              value={field.value ?? undefined}
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={t('prices.pickVariant')}
              options={options}
            />
          )}
        </Field>

        <div className="flex flex-wrap gap-x-4">
          <Field
            control={control}
            name="date"
            label={t('prices.date')}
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
          <Field
            control={control}
            name="currency"
            label={t('prices.currency')}
            required
            className="min-w-30 flex-1"
          >
            {(field) => (
              <Select
                {...field}
                options={[
                  { value: Currency.UZS, label: t('prices.cur.UZS') },
                  { value: Currency.USD, label: t('prices.cur.USD') },
                ]}
              />
            )}
          </Field>
        </div>

        <Field control={control} name="cost" label={t('prices.cost')} required>
          {(field) => (
            <InputNumber
              onKeyDown={blockNonDigits}
              formatter={groupThousands}
              parser={parseGrouped}
              {...field}
              className="w-full"
              min={0}
              stringMode={false}
              placeholder="0"
            />
          )}
        </Field>

        <MarkupCalculator
          cost={cost}
          price={price}
          onPrice={(next) =>
            setValue('price', next, { shouldValidate: true, shouldDirty: true })
          }
        />

        <Field
          control={control}
          name="price"
          label={t('prices.price')}
          required
        >
          {(field) => (
            <InputNumber
              onKeyDown={blockNonDigits}
              formatter={groupThousands}
              parser={parseGrouped}
              {...field}
              className="w-full"
              min={0}
              stringMode={false}
              placeholder="0"
            />
          )}
        </Field>

        <TextField
          control={control}
          name="note"
          label={t('prices.note')}
          maxLength={500}
        />
      </Form>
    </Drawer>
  );
}
