import { useEffect, useRef, useState } from 'react';
import { useCalculator } from '../hooks/useCalculator';
import { Display } from './Display';
import { Keypad } from './Keypad';

export function Calculator() {
  const {
    displayValue,
    rawInput,
    expression,
    activeOp,
    error,
    isLoading,
    inputDigit,
    inputDecimal,
    toggleSign,
    backspace,
    pasteValue,
    clear,
    selectBinaryOp,
    applyUnaryOp,
    evaluate,
  } = useCalculator();

  const keyboardFocusRef = useRef(false);
  const copyTimerRef = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handlePointerDown = () => {
      keyboardFocusRef.current = false;
    };

    const handlePaste = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData('text');
      if (!text) {
        return;
      }
      event.preventDefault();
      pasteValue(text);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        keyboardFocusRef.current = true;
        return;
      }

      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        if (event.key.toLowerCase() === 'c' && !window.getSelection()?.toString()) {
          if (error) {
            return;
          }
          event.preventDefault();
          if (navigator.clipboard?.writeText) {
            void navigator.clipboard
              .writeText(rawInput)
              .then(() => {
                setCopied(true);
                if (copyTimerRef.current !== null) {
                  window.clearTimeout(copyTimerRef.current);
                }
                copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
              })
              .catch(() => {});
          }
        }
        return;
      }

      if (event.altKey) {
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
        case 'r':
        case 'R':
          event.preventDefault();
          void applyUnaryOp('sqrt');
          break;
        case 'n':
        case 'N':
          event.preventDefault();
          toggleSign();
          break;
        case '=':
          event.preventDefault();
          void evaluate();
          break;
        case 'Enter': {
          // Only let native button activation handle Enter when focus arrived via keyboard (Tab).
          if (event.target instanceof HTMLButtonElement && keyboardFocusRef.current) {
            return;
          }
          event.preventDefault();
          void evaluate();
          break;
        }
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

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('paste', handlePaste);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('paste', handlePaste);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    rawInput,
    error,
    inputDigit,
    inputDecimal,
    toggleSign,
    selectBinaryOp,
    applyUnaryOp,
    evaluate,
    backspace,
    pasteValue,
    clear,
  ]);

  return (
    <section className="calculator" aria-labelledby="calculator-title">
      <header className="calc-header">
        <h1 id="calculator-title" className="calc-title">
          Calculator
        </h1>
        {copied && (
          <span className="calc-copied" role="status" aria-live="polite">
            Copied
          </span>
        )}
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
      <p className="calc-hint">
        Keys: 0-9 . + - * / ^ % · r (√) · n (±) · = / Enter · Backspace · Esc / Del
      </p>
    </section>
  );
}
