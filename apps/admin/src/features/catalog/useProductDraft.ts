import { useCallback, useMemo, useState } from 'react';
import {
  blankDraft,
  canCreate,
  draftVariants,
  halfPriced,
  type ProductDraft,
} from './newProduct';

export function useProductDraft(initial?: Partial<ProductDraft>) {
  const [draft, setDraft] = useState<ProductDraft>(() => ({
    ...blankDraft(initial?.scannedCode ?? null),
    ...initial,
  }));
  const [step, setStep] = useState(0);

  const patch = useCallback(
    (next: Partial<ProductDraft>) => setDraft((d) => ({ ...d, ...next })),
    [],
  );

  const variants = useMemo(() => draftVariants(draft.groups), [draft.groups]);

  return {
    draft,
    patch,
    step,
    setStep,
    variants,
    ready: canCreate(draft, variants),
    halfPriced: halfPriced(draft, variants),
  };
}
