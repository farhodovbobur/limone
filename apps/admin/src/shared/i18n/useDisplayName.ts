import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  displayName,
  type Locale,
  type Translations,
} from '@contract/shared/i18n/locales';
import { useUiLocale } from './locale';

export interface Named {
  name: string;
  translations?: Partial<Record<Locale, string>> | null;
}

export function useDisplayName(): (row: Named) => string {
  const locale = useUiLocale();

  return useCallback(
    (row: Named) =>
      displayName(
        {
          name: row.name,
          translations: (row.translations ?? null) as Translations | null,
        },
        locale,
      ),
    [locale],
  );
}

export function useNameCompare(): (a: Named, b: Named) => number {
  const { i18n } = useTranslation();
  const label = useDisplayName();
  return useCallback(
    (a: Named, b: Named) => label(a).localeCompare(label(b), i18n.language),
    [label, i18n.language],
  );
}
