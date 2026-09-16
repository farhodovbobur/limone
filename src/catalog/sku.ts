const LIMITS = { product: 20, size: 6, color: 10 } as const;

export function slugify(value: string, max: number): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, max);
}

export function shortCode(value: string, max: number): string {
  return value
    .split(/[\s-]+/)
    .map((word) => slugify(word, 3))
    .filter(Boolean)
    .join('')
    .slice(0, max);
}

export interface SkuParts {
  productCode: string | null;
  productName: string;
  sizeName: string;
  colorName: string;
  color2Name?: string | null;
}

export function buildSku(parts: SkuParts): string {
  const product = slugify(
    parts.productCode ?? parts.productName,
    LIMITS.product,
  );
  const tokens = [
    product,
    slugify(parts.sizeName, LIMITS.size),
    shortCode(parts.colorName, LIMITS.color),
  ];
  if (parts.color2Name) {
    tokens.push(shortCode(parts.color2Name, LIMITS.color));
  }
  return tokens.filter(Boolean).join('-');
}

export function uniqueSku(
  base: string,
  isTaken: (candidate: string) => boolean,
): string {
  if (!isTaken(base)) {
    return base;
  }
  for (let n = 2; n < 1000; n += 1) {
    const candidate = `${base}-${n}`;
    if (!isTaken(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Could not find a free SKU based on ${base}`);
}
