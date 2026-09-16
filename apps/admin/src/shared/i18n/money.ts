export function money(value: string | number, digits = 2): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  const [whole, fraction] = Math.abs(n).toFixed(digits).split('.');
  const spaced = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sign = n < 0 ? '-' : '';
  return fraction ? `${sign}${spaced}.${fraction}` : `${sign}${spaced}`;
}
