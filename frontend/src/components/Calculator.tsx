import { useEffect } from 'react';
import { useCalculator } from '../hooks/useCalculator';
import { Display } from './Display';
import { Keypad } from './Keypad';

export function Calculator() {
  const {
    displayValue,
    expression,
    activeOp,
    error,
    isLoading,
    inputDigit,
    inputDecimal,
    toggleSign,
    backspace,
    clear,
    selectBinaryOp,
    applyUnaryOp,
    evaluate,
  } = useCalculator();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        inputDigit(event.key);
        return;
      }

      switch (event.key) {
        case '.':
          event.preventDefault();
          inputDecimal();
          break;
        case '+':
          event.preventDefault();
          void selectBinaryOp('add');
          break;
        case '-':
          event.preventDefault();
          void selectBinaryOp('subtract');
          break;
        case '*':
          event.preventDefault();
          void selectBinaryOp('multiply');
          break;
        case '/':
          event.preventDefault();
          void selectBinaryOp('divide');
          break;
        case '^':
          event.preventDefault();
          void selectBinaryOp('power');
          break;
        case '%':
          event.preventDefault();
          void applyUnaryOp('percent');
          break;
        case '=':
          event.preventDefault();
          void evaluate();
          break;
        case 'Enter':
          // Let native button activation handle Enter when a keypad button is focused.
          if (event.target instanceof HTMLButtonElement) {
            return;
          }
          event.preventDefault();
          void evaluate();
          break;
        case 'Backspace':
          event.preventDefault();
          backspace();
          break;
        case 'Escape':
        case 'Delete':
          event.preventDefault();
          clear();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inputDigit, inputDecimal, selectBinaryOp, applyUnaryOp, evaluate, backspace, clear]);

  return (
    <section className="calculator" aria-labelledby="calculator-title">
      <header className="calc-header">
        <h1 id="calculator-title" className="calc-title">
          Calculator
        </h1>
      </header>
      <Display expression={expression} value={displayValue} error={error} isLoading={isLoading} />
      <Keypad
        activeOp={activeOp}
        isLoading={isLoading}
        onDigit={inputDigit}
        onDecimal={inputDecimal}
        onToggleSign={toggleSign}
        onBackspace={backspace}
        onClear={clear}
        onBinaryOp={(op) => void selectBinaryOp(op)}
        onUnaryOp={(op) => void applyUnaryOp(op)}
        onEvaluate={() => void evaluate()}
      />
      <p className="calc-hint">Keyboard: 0–9, + − * / ^ %, Enter, Backspace, Esc</p>
    </section>
  );
}
