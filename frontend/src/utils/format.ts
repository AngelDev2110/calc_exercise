import type { BinaryOperation } from '../api/calculatorApi';

export const MAX_INPUT_DIGITS = 15;

export const OPERATION_SYMBOLS: Record<BinaryOperation, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  power: '^',
};

export function countDigits(value: string): number {
  return value.replace(/[^0-9]/g, '').length;
}

export function parseDisplayNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Formats an API float64 result into a clean string without binary noise
 * (e.g., 0.30000000000000004 -> "0.3") and uses compact scientific notation
 * for very large or very small magnitudes.
 */
export function formatResult(value: number): string {
  if (!Number.isFinite(value)) {
    return 'Error';
  }
  if (value === 0) {
    return '0';
  }

  const abs = Math.abs(value);
  if (abs >= 1e12 || abs < 1e-6) {
    return value.toExponential(6).replace(/\.?0+e/, 'e');
  }

  return Number(value.toPrecision(12)).toString();
}

/**
 * Formats a display string with thousands separators on the integer part
 * while preserving in-progress decimals like "1000." or "12.00".
 */
export function formatDisplayValue(raw: string): string {
  if (raw === '' || raw === '-' || raw.includes('e') || raw.includes('E')) {
    return raw;
  }

  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const dotIndex = unsigned.indexOf('.');
  const intPart = dotIndex === -1 ? unsigned : unsigned.slice(0, dotIndex);
  const fracPart = dotIndex === -1 ? '' : unsigned.slice(dotIndex);
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return `${negative ? '-' : ''}${grouped}${fracPart}`;
}
