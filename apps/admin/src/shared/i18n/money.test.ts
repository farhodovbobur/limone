import { describe, expect, it } from 'vitest';
import { money } from './money';

describe('money', () => {
  it('separates thousands with a space, the way the inputs do', () => {
    expect(money(123456789)).toBe('123 456 789.00');
    expect(money(1699.93)).toBe('1 699.93');
    expect(money(999)).toBe('999.00');
  });

  it('drops the decimals when asked for none', () => {
    expect(money(123456789, 0)).toBe('123 456 789');
    expect(money(1699.93, 0)).toBe('1 700');
  });

  it('keeps the minus in front of the digits, not inside them', () => {
    expect(money(-1234.5)).toBe('-1 234.50');
  });

  it('reads a numeric string, which is how money arrives from the API', () => {
    expect(money('87500.00')).toBe('87 500.00');
  });

  it('renders nothing rather than NaN for a value that is not a number', () => {
    expect(money('')).toBe('0.00');
    expect(money('abc')).toBe('');
  });
});
