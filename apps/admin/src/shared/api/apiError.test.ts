import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { apiError } from './apiError';

const answered = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, null, {
    status,
    statusText: '',
    data,
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
  });

describe('apiError', () => {
  it('carries the sentence a thrown HttpException sent', () => {
    const { status, detail } = apiError(
      answered(409, { statusCode: 409, message: 'Stock would go negative' }),
    );

    expect(status).toBe(409);
    expect(detail).toBe('Stock would go negative');
  });

  it('joins the list a validation failure sends', () => {
    expect(
      apiError(
        answered(400, { message: ['date is required', 'note too long'] }),
      ).detail,
    ).toBe('date is required. note too long');
  });

  it('reports no status when the request never got an answer', () => {
    const offline = new AxiosError('Network Error', 'ERR_NETWORK');

    expect(apiError(offline)).toEqual({ status: undefined, detail: undefined });
  });

  it('leaves detail empty when the answer carries no message', () => {
    expect(apiError(answered(502, {}))).toEqual({
      status: 502,
      detail: undefined,
    });
  });

  it('ignores a blank message rather than showing an empty toast', () => {
    expect(apiError(answered(500, { message: '   ' })).detail).toBeUndefined();
  });

  it('shrugs at anything that is not an axios error', () => {
    expect(apiError(new Error('boom'))).toEqual({});
  });
});
