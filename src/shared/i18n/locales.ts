export const LOCALES = ['uz', 'ru', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'uz';

export type Translations = Partial<Record<Locale, string>> & {
  [DEFAULT_LOCALE]: string;
};

export interface Translatable {
  name: string;
  translations: Translations | null;
}

export const displayName = (row: Translatable, locale: Locale): string =>
  row.translations?.[locale] ?? row.translations?.[DEFAULT_LOCALE] ?? row.name;
