import { describe, expect, it } from 'vitest';
import type {
  DocumentFormValues,
  UndoFormValues,
} from './document-form.schema';
import {
  countDocumentSchema,
  undoFormSchema,
  shelfDocumentSchema,
} from './document-form.schema';

describe('an empty note', () => {
  it('leaves a reversal with no note at all, not an empty one', () => {
    const parsed = undoFormSchema.parse({ date: '2026-09-05', note: '' });

    expect(parsed.note).toBeUndefined();
    expect('note' in parsed).toBe(true);
  });

  it.each([
    ['receipt or issue', shelfDocumentSchema, 1],
    ['count', countDocumentSchema, 0],
  ])('does the same on a %s document', (_name, schema, qty) => {
    const parsed = schema.parse({
      date: '2026-09-05',
      note: '',
      lines: [{ variantId: 1, qty }],
    });

    expect(parsed.note).toBeUndefined();
  });

  it('keeps a note that was actually typed', () => {
    expect(
      undoFormSchema.parse({ date: '2026-09-05', note: ' fix ' }).note,
    ).toBe('fix');
  });
});

const emptyDocument: DocumentFormValues = {
  date: '2026-09-05',
  lines: [{ variantId: null, qty: null }],
};

const filledDocument: DocumentFormValues = {
  ...emptyDocument,
  note: 'stock count',
  lines: [{ variantId: 1, qty: 2 }],
};

const emptyUndo: UndoFormValues = { date: '2026-09-05' };
const filledUndo: UndoFormValues = { date: '2026-09-05', note: 'typo' };

describe('the shape a form actually holds', () => {
  it('starts a line with both boxes empty', () => {
    expect(emptyDocument.lines[0]).toEqual({ variantId: null, qty: null });
    expect(emptyDocument.note).toBeUndefined();
  });

  it('carries a note once one is typed', () => {
    expect(filledDocument.note).toBe('stock count');
    expect(filledUndo.note).toBe('typo');
    expect(emptyUndo.note).toBeUndefined();
  });
});
