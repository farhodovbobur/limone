import { describe, expect, it, vi } from 'vitest';
import { blockNonDigits, groupThousands, parseGrouped } from './numberInput';

const press = (key: string, mods: Partial<Record<string, boolean>> = {}) => {
  const preventDefault = vi.fn();
  blockNonDigits({ key, preventDefault, ...mods } as never);
  return preventDefault.mock.calls.length > 0;
};

describe('blockNonDigits', () => {
  it('lets digits and a decimal point through', () => {
    for (const key of ['0', '5', '9', '.']) expect(press(key)).toBe(false);
  });

  it('refuses letters and symbols', () => {
    for (const key of ['a', 'ф', '-', '+', 'e', ' '])
      expect(press(key)).toBe(true);
  });

  it('leaves the editing keys alone — their names are longer than one character', () => {
    for (const key of ['Backspace', 'Delete', 'ArrowLeft', 'Tab', 'Enter'])
      expect(press(key)).toBe(false);
  });

  it('does not block a shortcut, so copy and paste still work', () => {
    expect(press('a', { ctrlKey: true })).toBe(false);
    expect(press('v', { metaKey: true })).toBe(false);
  });
});

describe('groupThousands', () => {
  it('separates the whole part in threes', () => {
    expect(groupThousands(123456789)).toBe('123 456 789');
    expect(groupThousands(1000)).toBe('1 000');
    expect(groupThousands(999)).toBe('999');
  });

  it('leaves the decimals ungrouped', () => {
    expect(groupThousands('1234.5678')).toBe('1 234.5678');
    expect(groupThousands('0.123456')).toBe('0.123456');
  });

  it('renders an empty box as empty, not as a zero', () => {
    expect(groupThousands(undefined)).toBe('');
    expect(groupThousands('')).toBe('');
  });
});

describe('parseGrouped', () => {
  it('undoes the grouping', () => {
    expect(parseGrouped('123 456 789')).toBe(123456789);
    expect(parseGrouped('1 234.56')).toBe(1234.56);
  });

  it('drops anything that is not a number', () => {
    expect(parseGrouped('12ab34')).toBe(1234);
  });

  it('answers empty for an emptied box — not zero, and not NaN', () => {
    for (const input of ['', undefined, 'abc']) {
      const parsed = parseGrouped(input);
      expect(parsed).not.toBeNaN();
      expect(parsed).toBe('' as unknown as number);
    }
  });
});
