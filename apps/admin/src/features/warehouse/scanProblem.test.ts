import { describe, expect, it } from 'vitest';
import { scanProblem } from './scanProblem';

describe('scanProblem', () => {
  it('tells a mistyped code from an unknown one', () => {
    expect(scanProblem(400)).toBe('warehouse.scanMistyped');
    expect(scanProblem(404)).toBe('warehouse.scanUnknown');
  });

  it('says nothing about the code when the API did not answer', () => {
    expect(scanProblem(undefined)).toBe('data.errBody');
    expect(scanProblem(500)).toBe('data.errBody');
  });
});
