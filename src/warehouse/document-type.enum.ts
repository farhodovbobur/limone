export enum DocumentType {
  OPENING = 'OPENING',
  ISSUE = 'ISSUE',
  SALE = 'SALE',
  RETURN = 'RETURN',
  ADJUSTMENT = 'ADJUSTMENT',
  REVERSAL = 'REVERSAL',
}

export const OWNED_BY_SALES: ReadonlySet<DocumentType> = new Set([
  DocumentType.SALE,
  DocumentType.RETURN,
]);
