import { StyleProvider } from '@ant-design/cssinjs';
import { QueryClientProvider } from '@tanstack/react-query';
import { App as AntApp, ConfigProvider } from 'antd';
import type { Locale } from 'antd/es/locale';
import enUS from 'antd/locale/en_US';
import ruRU from 'antd/locale/ru_RU';
import uzUZ from 'antd/locale/uz_UZ';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter } from 'react-router';
import { ErrorBoundary } from '../shared/components/ErrorBoundary';
import { queryClient } from './queryClient';
import { theme } from './theme';
import '../shared/i18n';

const ANTD_LOCALES: Record<string, Locale> = {
  uz: uzUZ,
  ru: ruRU,
  en: enUS,
};

export function Providers({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const short = i18n.language.split('-')[0];

  return (
    <StyleProvider layer>
      <ConfigProvider theme={theme} locale={ANTD_LOCALES[short] ?? ruRU}>
        <AntApp>
          <ErrorBoundary>
            <QueryClientProvider client={queryClient}>
              <BrowserRouter>{children}</BrowserRouter>
            </QueryClientProvider>
          </ErrorBoundary>
        </AntApp>
      </ConfigProvider>
    </StyleProvider>
  );
}
