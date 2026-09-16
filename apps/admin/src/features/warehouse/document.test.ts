import { describe, expect, it } from 'vitest';
import {
  countDocumentSchema,
  shelfDocumentSchema,
} from './schemas/document-form.schema';

const doc = (qty: number, lines = 1) => ({
  date: '2026-08-29',
  note: '',
  lines: Array.from({ length: lines }, () => ({ variantId: 1, qty })),
});

describe('document schemas', () => {
  it('lets a count report an empty shelf, and a receipt not', () => {
    expect(countDocumentSchema.safeParse(doc(0)).success).toBe(true);
    expect(shelfDocumentSchema.safeParse(doc(0)).success).toBe(false);
  });

  it('refuses a negative on either', () => {
    expect(countDocumentSchema.safeParse(doc(-1)).success).toBe(false);
    expect(shelfDocumentSchema.safeParse(doc(-1)).success).toBe(false);
  });

  it('refuses fractions — a garment is a whole thing', () => {
    expect(shelfDocumentSchema.safeParse(doc(1.5)).success).toBe(false);
  });

  it('caps a document where the API caps it, rather than at a 400', () => {
    expect(shelfDocumentSchema.safeParse(doc(1, 500)).success).toBe(true);
    expect(shelfDocumentSchema.safeParse(doc(1, 501)).success).toBe(false);
  });

  it('needs a line: an empty document is not a document', () => {
    expect(
      shelfDocumentSchema.safeParse({ date: '2026-08-29', note: '', lines: [] })
        .success,
    ).toBe(false);
  });

  it('needs a real date, not a typed one', () => {
    expect(
      shelfDocumentSchema.safeParse({ ...doc(1), date: '29.08.2026' }).success,
    ).toBe(false);
  });
});
