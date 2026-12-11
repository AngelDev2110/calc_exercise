import type { ReactNode } from 'react';
import type { BinaryOperation, UnaryOperation } from '../api/calculatorApi';

interface KeypadProps {
  activeOp: BinaryOperation | null;
  isLoading: boolean;
  onDigit: (digit: string) => void;
  onDecimal: () => void;
  onToggleSign: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onBinaryOp: (op: BinaryOperation) => void;
  onUnaryOp: (op: UnaryOperation) => void;
  onEvaluate: () => void;
}

function KeyIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="key-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const ICONS = {
  backspace: (
    <KeyIcon>
      <path d="M20 6H9.5L4 12l5.5 6H20a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1Z" strokeWidth={1.85} />
      <path d="M16.5 9.5l-5 5" strokeWidth={1.85} />
      <path d="M11.5 9.5l5 5" strokeWidth={1.85} />
    </KeyIcon>
  ),
  power: (
    <KeyIcon>
      <path d="M5.5 11.5l6.5 6.5" />
      <path d="M12 11.5l-6.5 6.5" />
      <path d="M14.5 5.5l2.5 3.8 2.5-3.8" strokeWidth={1.85} />
      <path d="M17 9.3v3.2" strokeWidth={1.85} />
    </KeyIcon>
  ),
  percent: (
    <KeyIcon>
      <path d="M18 6L6 18" />
      <circle cx="8" cy="8" r="2.25" />
      <circle cx="16" cy="16" r="2.25" />
    </KeyIcon>
  ),
  sqrt: (
    <KeyIcon>
      <path d="M4 13.5l3.2 5.5L11.5 6H20" />
    </KeyIcon>
  ),
  sign: (
    <KeyIcon>
      <path d="M12 4.75v6.5" />
      <path d="M8.75 8h6.5" />
      <path d="M8.75 17.5h6.5" />
    </KeyIcon>
  ),
  divide: (
    <KeyIcon>
      <path d="M5.5 12h13" />
      <circle cx="12" cy="6.75" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="12" cy="17.25" r="1.35" fill="currentColor" stroke="none" />
    </KeyIcon>
  ),
  multiply: (
    <KeyIcon>
      <path d="M7 7l10 10" />
      <path d="M17 7L7 17" />
    </KeyIcon>
  ),
  subtract: (
    <KeyIcon>
      <path d="M6 12h12" />
    </KeyIcon>
  ),
  add: (
    <KeyIcon>
      <path d="M12 6v12" />
      <path d="M6 12h12" />
    </KeyIcon>
  ),
  equals: (
    <KeyIcon>
      <path d="M6 9.25h12" />
      <path d="M6 14.75h12" />
    </KeyIcon>
  ),
};

export function Keypad({
  activeOp,
  isLoading,
  onDigit,
  onDecimal,
  onToggleSign,
  onBackspace,
  onClear,
  onBinaryOp,
  onUnaryOp,
  onEvaluate,
}: KeypadProps) {
  const busy = isLoading || undefined;

  return (
    <div className="calc-keypad" role="group" aria-label="Calculator keypad">
      {/* Row 1 */}
      <button type="button" className="key key-action span-2" aria-label="Clear" onClick={onClear}>
        C
      </button>
      <button
        type="button"
        className="key key-fn"
        aria-label="Backspace"
        aria-disabled={busy}
        onClick={onBackspace}
      >
        {ICONS.backspace}
      </button>
      <button
        type="button"
        className="key key-op"
        aria-label="Power"
        aria-pressed={activeOp === 'power'}
        aria-disabled={busy}
        onClick={() => onBinaryOp('power')}
      >
        {ICONS.power}
      </button>

      {/* Row 2 */}
      <button
        type="button"
        className="key key-fn"
        aria-label="Percent"
        aria-disabled={busy}
        onClick={() => onUnaryOp('percent')}
      >
        {ICONS.percent}
      </button>
      <button
        type="button"
        className="key key-fn"
        aria-label="Square root"
        aria-disabled={busy}
        onClick={() => onUnaryOp('sqrt')}
      >
        {ICONS.sqrt}
      </button>
      <button
        type="button"
        className="key key-fn"
        aria-label="Toggle sign"
        aria-disabled={busy}
        onClick={onToggleSign}
      >
        {ICONS.sign}
      </button>
      <button
        type="button"
        className="key key-op"
        aria-label="Divide"
        aria-pressed={activeOp === 'divide'}
        aria-disabled={busy}
        onClick={() => onBinaryOp('divide')}
      >
        {ICONS.divide}
      </button>

      {/* Row 3 */}
      {(['7', '8', '9'] as const).map((digit) => (
        <button
          key={digit}
          type="button"
          className="key key-digit"
          aria-disabled={busy}
          onClick={() => onDigit(digit)}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        className="key key-op"
        aria-label="Multiply"
        aria-pressed={activeOp === 'multiply'}
        aria-disabled={busy}
        onClick={() => onBinaryOp('multiply')}
      >
        {ICONS.multiply}
      </button>

      {/* Row 4 */}
      {(['4', '5', '6'] as const).map((digit) => (
        <button
          key={digit}
          type="button"
          className="key key-digit"
          aria-disabled={busy}
          onClick={() => onDigit(digit)}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        className="key key-op"
        aria-label="Subtract"
        aria-pressed={activeOp === 'subtract'}
        aria-disabled={busy}
        onClick={() => onBinaryOp('subtract')}
      >
        {ICONS.subtract}
      </button>

      {/* Row 5 */}
      {(['1', '2', '3'] as const).map((digit) => (
        <button
          key={digit}
          type="button"
          className="key key-digit"
          aria-disabled={busy}
          onClick={() => onDigit(digit)}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        className="key key-op"
        aria-label="Add"
        aria-pressed={activeOp === 'add'}
        aria-disabled={busy}
        onClick={() => onBinaryOp('add')}
      >
        {ICONS.add}
      </button>

      {/* Row 6 */}
      <button
        type="button"
        className="key key-digit span-2"
        aria-disabled={busy}
        onClick={() => onDigit('0')}
      >
        0
      </button>
      <button
        type="button"
        className="key key-digit"
        aria-label="Decimal point"
        aria-disabled={busy}
        onClick={onDecimal}
      >
        .
      </button>
      <button
        type="button"
        className="key key-equals"
        aria-label="Equals"
        aria-disabled={busy}
        onClick={onEvaluate}
      >
        {ICONS.equals}
      </button>
    </div>
  );
}
