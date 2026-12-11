import { describe, expect, it } from 'vitest';
import {
  countDigits,
  formatDisplayValue,
  formatResult,
  parseDisplayNumber,
} from './format';

describe('countDigits', () => {
  it('counts only numeric digits and ignores signs and decimals', () => {
    expect(countDigits('0')).toBe(1);
    expect(countDigits('-123.45')).toBe(5);
    expect(countDigits('')).toBe(0);
    expect(countDigits('-.')).toBe(0);
  });
});

describe('parseDisplayNumber', () => {
  it('parses valid numeric strings including trailing decimal points', () => {
    expect(parseDisplayNumber('0')).toBe(0);
    expect(parseDisplayNumber('-42.5')).toBe(-42.5);
    expect(parseDisplayNumber('12.')).toBe(12);
    expect(parseDisplayNumber(' 1e6 ')).toBe(1_000_000);
  });

  it('returns null for incomplete or non-finite strings', () => {
    expect(parseDisplayNumber('')).toBeNull();
    expect(parseDisplayNumber('   ')).toBeNull();
    expect(parseDisplayNumber('-')).toBeNull();
    expect(parseDisplayNumber('.')).toBeNull();
    expect(parseDisplayNumber('-.')).toBeNull();
    expect(parseDisplayNumber('abc')).toBeNull();
    expect(parseDisplayNumber('Infinity')).toBeNull();
  });
});

describe('formatResult', () => {
  it('normalizes zero and negative zero', () => {
    expect(formatResult(0)).toBe('0');
    expect(formatResult(-0)).toBe('0');
  });

  it('eliminates IEEE 754 binary noise in common decimal arithmetic', () => {
    expect(formatResult(0.1 + 0.2)).toBe('0.3');
    expect(formatResult(0.3 - 0.1)).toBe('0.2');
    expect(formatResult(10 / 3)).toBe('3.33333333333');
    expect(formatResult(-12.5)).toBe('-12.5');
  });

  it('uses compact scientific notation for very large or very small magnitudes', () => {
    expect(formatResult(1e12)).toBe('1e+12');
    expect(formatResult(-2.5e15)).toBe('-2.5e+15');
    expect(formatResult(1e-7)).toBe('1e-7');
    expect(formatResult(2.5e-8)).toBe('2.5e-8');
    expect(formatResult(1e-6)).toBe('0.000001');
  });

  it('returns Error for non-finite values', () => {
    expect(formatResult(Number.NaN)).toBe('Error');
    expect(formatResult(Number.POSITIVE_INFINITY)).toBe('Error');
    expect(formatResult(Number.NEGATIVE_INFINITY)).toBe('Error');
  });
});

describe('formatDisplayValue', () => {
  it('adds thousands separators to integer digits while preserving signs and decimals', () => {
    expect(formatDisplayValue('1000')).toBe('1,000');
    expect(formatDisplayValue('1234567.89')).toBe('1,234,567.89');
    expect(formatDisplayValue('-12345')).toBe('-12,345');
    expect(formatDisplayValue('1000.')).toBe('1,000.');
    expect(formatDisplayValue('1000.50')).toBe('1,000.50');
  });

  it('leaves empty, bare minus, and scientific notation values unchanged', () => {
    expect(formatDisplayValue('')).toBe('');
    expect(formatDisplayValue('-')).toBe('-');
    expect(formatDisplayValue('1.5e+12')).toBe('1.5e+12');
    expect(formatDisplayValue('2.5E-8')).toBe('2.5E-8');
  });
});
