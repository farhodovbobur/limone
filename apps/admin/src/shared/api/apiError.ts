import { AxiosError } from 'axios';

export function apiError(error: unknown): {
  status?: number;
  detail?: string;
} {
  if (!(error instanceof AxiosError)) {
    return {};
  }
  const status = error.response?.status;
  const body = error.response?.data as { message?: unknown } | undefined;
  const raw = body?.message;
  const detail =
    typeof raw === 'string' && raw.trim() !== ''
      ? raw
      : Array.isArray(raw) && raw.length
        ? raw.filter((m) => typeof m === 'string').join('. ')
        : undefined;

  return { status, detail };
}
