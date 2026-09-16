import {
  DEFAULT_LOCALE,
  LOCALES,
  type Locale,
} from '@contract/shared/i18n/locales';
import { useTranslation } from 'react-i18next';

export function useUiLocale(): Locale {
  const { i18n } = useTranslation();
  const short = i18n.language.split('-')[0];
  return (LOCALES as readonly string[]).includes(short)
    ? (short as Locale)
    : DEFAULT_LOCALE;
}

export const nameFor = (
  translations: Partial<Record<Locale, string>> | null | undefined,
  locale: Locale,
  name: string,
): string => translations?.[locale] || (locale === DEFAULT_LOCALE ? name : '');

export const formTranslations = (
  translations?: Partial<Record<Locale, string>> | null,
): Record<Locale, string> =>
  Object.fromEntries(
    LOCALES.map((locale) => [locale, translations?.[locale] ?? '']),
  ) as Record<Locale, string>;

export const wireTranslations = (
  values: Partial<Record<Locale, string>>,
): Partial<Record<Locale, string>> =>
  Object.fromEntries(
    LOCALES.map((locale) => [locale, values[locale]?.trim() || undefined]),
  );

export const searchableNames = (
  translations?: Partial<Record<Locale, string>> | null,
): string =>
  LOCALES.map((locale) => translations?.[locale] ?? '')
    .filter(Boolean)
    .join(' ');
