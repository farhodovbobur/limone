import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, Drawer, Form, Switch } from 'antd';
import { AxiosError } from 'axios';
import {
  Controller,
  useForm,
  type DefaultValues,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { contractResolver } from '../../../shared/contractResolver';
import { useDisplayName } from '../../../shared/i18n/useDisplayName';
import { TextField, type TextPath } from '../../../shared/components/Field';
import type { ReferenceRow } from '../api/referenceApi';
import type { ReferenceConfig, ReferenceFormBase } from './referenceConfig';

export function ReferenceDrawer<
  TRow extends ReferenceRow,
  TForm extends ReferenceFormBase & FieldValues,
>({
  config,
  row,
  onClose,
}: {
  config: ReferenceConfig<TRow, TForm>;
  row?: TRow;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const label = useDisplayName();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const isEdit = row !== undefined;

  const { control, handleSubmit } = useForm<TForm, unknown, TForm>({
    resolver: contractResolver<TForm>(config.schema, config.messages),
    defaultValues: config.defaults(row) as DefaultValues<TForm>,
  });

  const save = useMutation({
    mutationFn: (values: TForm) => {
      const payload = config.toPayload(values);
      return isEdit
        ? config.api.update(row.id, payload)
        : config.api.create(payload);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({
        queryKey: ['reference', config.key],
      });
      message.success(
        t(isEdit ? 'reference.saved' : 'reference.created', {
          name: label(saved),
        }),
      );
      onClose();
    },
    onError: (err) => {
      const conflict =
        err instanceof AxiosError && err.response?.status === 409;
      message.error(t(conflict ? 'reference.taken' : 'data.errBody'));
    },
  });

  const submit = () => void handleSubmit((v) => save.mutate(v))();

  return (
    <Drawer
      open
      onClose={onClose}
      size={480}
      title={
        <div className="text-lg font-medium">
          {t(isEdit ? 'reference.editTitle' : 'reference.addTitle', {
            what: t(`reference.one.${config.key}`),
          })}
        </div>
      }
      footer={
        <div className="flex justify-end gap-2.5">
          <Button onClick={onClose}>{t('form.cancel')}</Button>
          <Button type="primary" loading={save.isPending} onClick={submit}>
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
        <TextField
          control={control}
          name={'name' as TextPath<TForm>}
          label={t('reference.name')}
          required
          maxLength={config.nameMaxLength}
        />

        {config.fields?.(control)}

        <Controller
          control={control}
          name={'isActive' as FieldPath<TForm>}
          render={({ field }) => (
            <div className="mt-1 flex items-center justify-between gap-4 rounded-xl border border-line px-3.5 py-3">
              <div className="text-[13px] font-medium">
                {t('reference.activeTitle')}
              </div>
              <Switch checked={field.value} onChange={field.onChange} />
            </div>
          )}
        />
      </Form>
    </Drawer>
  );
}
