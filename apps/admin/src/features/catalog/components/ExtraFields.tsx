import { LOCALES } from '@contract/shared/i18n/locales';
import { Collapse, Input } from 'antd';
import type { ReactNode } from 'react';
import {
  useWatch,
  type Control,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Field } from '../../../shared/components/Field';
import { nameFor } from '../../../shared/i18n/locale';
import type { ReferenceFormBase } from './referenceConfig';

type Translatable = ReferenceFormBase & {
  translations: Partial<Record<(typeof LOCALES)[number], string>>;
};

export function ExtraFields<T extends Translatable & FieldValues>({
  control,
  label,
  children,
}: {
  control: Control<T>;
  label?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const name = useWatch({ control, name: 'name' as FieldPath<T> }) as string;

  return (
    <Collapse
      ghost
      className="mb-2 -ml-4"
      items={[
        {
          key: 'translations',
          label: (
            <span className="text-[13px] text-ink-secondary">
              {label ?? t('reference.translations')}
            </span>
          ),
          children: (
            <div className="flex flex-col gap-3 [&_.ant-form-item]:mb-0">
              <div className="@container">
                <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-3">
                  {LOCALES.map((locale) => (
                    <Field
                      key={locale}
                      control={control}
                      name={`translations.${locale}` as FieldPath<T>}
                      label={t(`lang.${locale}`)}
                    >
                      {(field) => (
                        <Input
                          {...field}
                          value={nameFor(
                            { [locale]: field.value as string },
                            locale,
                            name ?? '',
                          )}
                          maxLength={100}
                        />
                      )}
                    </Field>
                  ))}
                </div>
              </div>
              {children}
            </div>
          ),
        },
      ]}
    />
  );
}
