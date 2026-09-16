export function scanProblem(status: number | undefined): string {
  if (status === 400) return 'warehouse.scanMistyped';
  if (status === 404) return 'warehouse.scanUnknown';
  return 'data.errBody';
}
