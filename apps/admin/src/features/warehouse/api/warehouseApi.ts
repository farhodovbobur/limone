import {
  DocumentType,
  OWNED_BY_SALES,
} from '@contract/warehouse/document-type.enum';
import { api } from '../../../shared/api/axios';
import type { ProductVariant } from '../../catalog/api/productsApi';

export { DocumentType, OWNED_BY_SALES };

export interface WarehouseDocument {
  id: number;
  number: string;
  type: DocumentType;
  date: string;
  clientRef: string | null;
  note: string | null;
  reversesDocumentId: number | null;
  createdBy: number;
  createdAt: string;
  updatedAt: string;
}

export interface Movement {
  id: number;
  documentId: number;
  document: WarehouseDocument;
  variantId: number;
  qty: number;
  correctsMovementId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Balance {
  id: number;
  variantId: number;
  variant: ProductVariant;
  qty: number;
  createdAt: string;
  updatedAt: string;
}

export interface Paged<T> {
  rows: T[];
  total: number;
}

export interface PostedDocument {
  document: WarehouseDocument;
  movements: Movement[];
  replayed: boolean;
}

export interface DocumentHeader {
  date: string;
  clientRef?: string | null;
  note?: string | null;
}

export interface ShelfLine {
  variantId: number;
  qty: number;
}

export interface CountedLine {
  variantId: number;
  countedQty: number;
}

const cleaned = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined));

export const balancesApi = {
  list: (filter: {
    productId?: number;
    variantId?: number;
    inStock?: boolean;
    limit?: number;
    offset?: number;
  }) =>
    api
      .get<Paged<Balance>>('/warehouse-balances', { params: cleaned(filter) })
      .then((r) => r.data),
  of: (variantId: number) =>
    api
      .get<{ variantId: number; qty: number }>(
        `/warehouse-balances/${variantId}`,
      )
      .then((r) => r.data),
};

export const movementsApi = {
  history: (filter: { variantId?: number; limit?: number; offset?: number }) =>
    api
      .get<Paged<Movement>>('/warehouse-movements', { params: cleaned(filter) })
      .then((r) => r.data),

  opening: (input: DocumentHeader & { lines: ShelfLine[] }) =>
    api
      .post<PostedDocument>('/warehouse-movements/opening', input)
      .then((r) => r.data),

  issue: (input: DocumentHeader & { lines: ShelfLine[] }) =>
    api
      .post<PostedDocument>('/warehouse-movements/issue', input)
      .then((r) => r.data),

  count: (input: DocumentHeader & { lines: CountedLine[] }) =>
    api
      .post<PostedDocument | null>('/warehouse-movements/count', input)
      .then((r) => r.data),

  correct: (input: {
    movementId: number;
    date: string;
    note?: string | null;
  }) =>
    api
      .post<PostedDocument>('/warehouse-movements/adjustment', input)
      .then((r) => r.data),
};
