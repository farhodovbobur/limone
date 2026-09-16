import { warehouseFields } from '@contract/warehouse/dto/warehouse-fields.schema';
import { z } from 'zod';
import { blank } from '../../../shared/zod';

const header = {
  date: warehouseFields.date,
  note: blank(warehouseFields.note),
};

const withQty = (qty: z.ZodType) =>
  z
    .array(z.object({ variantId: warehouseFields.id, qty }).strict())
    .min(1)
    .max(500);

export const shelfDocumentSchema = z.object({
  ...header,
  lines: withQty(warehouseFields.qty),
});

export const countDocumentSchema = z.object({
  ...header,
  lines: withQty(warehouseFields.countedQty),
});

export interface DocumentLineValues {
  variantId: number | null;
  qty: number | null;
}

export type DocumentFormValues = Omit<
  z.infer<typeof shelfDocumentSchema>,
  'lines'
> & { lines: DocumentLineValues[] };

export const undoFormSchema = z.object({
  date: warehouseFields.date,
  note: blank(warehouseFields.note),
});

export type UndoFormValues = z.infer<typeof undoFormSchema>;
