import { api } from '../../../shared/api/axios';

export type RateSource = 'MANUAL' | 'CBU';

export interface ExchangeRate {
  id: number;
  date: string;
  rate: string;
  source: RateSource;
  createdAt: string;
  updatedAt: string;
}

export const ratesApi = {
  list: (limit = 90) =>
    api
      .get<ExchangeRate[]>('/exchange-rates', { params: { limit } })
      .then((r) => r.data),
  create: (input: { date: string; rate: number }) =>
    api.post<ExchangeRate>('/exchange-rates', input).then((r) => r.data),
  update: (id: number, input: { rate: number }) =>
    api.patch<ExchangeRate>(`/exchange-rates/${id}`, input).then((r) => r.data),
};
