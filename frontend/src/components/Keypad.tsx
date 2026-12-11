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
        ⌫
      </button>
      <button
        type="button"
        className="key key-op"
        aria-label="Power"
        aria-pressed={activeOp === 'power'}
        aria-disabled={busy}
        onClick={() => onBinaryOp('power')}
      >
        x<sup>y</sup>
      </button>

      {/* Row 2 */}
      <button
        type="button"
        className="key key-fn"
        aria-label="Percent"
        aria-disabled={busy}
        onClick={() => onUnaryOp('percent')}
      >
        %
      </button>
      <button
        type="button"
        className="key key-fn"
        aria-label="Square root"
        aria-disabled={busy}
        onClick={() => onUnaryOp('sqrt')}
      >
        √
      </button>
      <button
        type="button"
        className="key key-fn"
        aria-label="Toggle sign"
        aria-disabled={busy}
        onClick={onToggleSign}
      >
        ±
      </button>
      <button
        type="button"
        className="key key-op"
        aria-label="Divide"
        aria-pressed={activeOp === 'divide'}
        aria-disabled={busy}
        onClick={() => onBinaryOp('divide')}
      >
        ÷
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
        ×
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
        −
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
        +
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
        =
      </button>
    </div>
  );
}
