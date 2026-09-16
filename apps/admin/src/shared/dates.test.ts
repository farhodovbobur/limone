import { afterEach, describe, expect, it, vi } from 'vitest';
import { DISPLAY_DATE, showDate, WIRE_DATE, wireToday } from './dates';

describe('wireToday', () => {
  afterEach(() => vi.useRealTimers());

  it.each(['2026-09-02T21:30:00Z', '2026-09-02T02:30:00Z'])(
    'answers the local calendar day at %s',
    (instant) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(instant));
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');

      expect(wireToday()).toBe(
        `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      );
    },
  );
});

describe('showDate', () => {
  it('turns the wire day into the one this workshop writes', () => {
    expect(showDate('2026-09-02')).toBe('02.09.2026');
    expect(showDate('2026-12-31')).toBe('31.12.2026');
  });

  it('keeps the leading zeros, so a column of dates stays a column', () => {
    expect(showDate('2026-01-05')).toBe('05.01.2026');
  });

  it('reads the wire day as local, not UTC', () => {
    expect(showDate('2026-09-02').startsWith('02.')).toBe(true);
  });

  it('is the only pair of formats there is', () => {
    expect(WIRE_DATE).toBe('YYYY-MM-DD');
    expect(DISPLAY_DATE).toBe('DD.MM.YYYY');
  });
});
