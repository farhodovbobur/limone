import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  claimRefreshSlot,
  clearActivity,
  DEFAULT_IDLE_LIMIT_MS,
  idleFor,
  isIdleExpired,
  lastActivityAt,
  markActivity,
} from './activity';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
} satisfies Storage);

describe('activity', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-05T10:00:00Z'));
  });

  afterEach(() => vi.useRealTimers());

  it('reads a missing stamp as "now", never as 1970', () => {
    expect(isIdleExpired(DEFAULT_IDLE_LIMIT_MS)).toBe(false);
    expect(idleFor()).toBe(0);
  });

  it('records activity and measures the gap in wall-clock time', () => {
    markActivity(true);
    vi.advanceTimersByTime(90 * 60 * 1000);
    expect(idleFor()).toBe(90 * 60 * 1000);
    expect(isIdleExpired(DEFAULT_IDLE_LIMIT_MS)).toBe(false);
  });

  it('expires exactly at the limit, not a tick later', () => {
    markActivity(true);
    vi.advanceTimersByTime(DEFAULT_IDLE_LIMIT_MS - 1);
    expect(isIdleExpired(DEFAULT_IDLE_LIMIT_MS)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(isIdleExpired(DEFAULT_IDLE_LIMIT_MS)).toBe(true);
  });

  it('survives a sleeping laptop — the gap is measured, not counted', () => {
    markActivity(true);
    vi.setSystemTime(new Date('2026-08-05T13:00:00Z'));
    expect(isIdleExpired(DEFAULT_IDLE_LIMIT_MS)).toBe(true);
  });

  it('throttles writes but honours a forced one', () => {
    markActivity(true);
    const first = lastActivityAt();

    vi.advanceTimersByTime(5_000);
    markActivity();
    expect(lastActivityAt()).toBe(first);

    markActivity(true);
    expect(lastActivityAt()).toBe(first + 5_000);
  });

  it('lets the write through once the throttle window passes', () => {
    markActivity(true);
    const first = lastActivityAt();
    vi.advanceTimersByTime(20_000);
    markActivity();
    expect(lastActivityAt()).toBe(first + 20_000);
  });

  it('gives the refresh slot to one caller at a time', () => {
    expect(claimRefreshSlot()).toBe(true);
    expect(claimRefreshSlot()).toBe(false);
  });

  it('reopens the refresh slot after the lock window', () => {
    expect(claimRefreshSlot()).toBe(true);
    vi.advanceTimersByTime(30_000);
    expect(claimRefreshSlot()).toBe(true);
  });

  it('clears both keys on sign-out', () => {
    markActivity(true);
    claimRefreshSlot();
    clearActivity();
    expect(localStorage.getItem('limone-activity')).toBeNull();
    expect(localStorage.getItem('limone-refresh-lock')).toBeNull();
  });
});
