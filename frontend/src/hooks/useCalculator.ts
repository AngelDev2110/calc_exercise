import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  calculateBinary,
  calculateUnary,
  type BinaryOperation,
  type UnaryOperation,
} from '../api/calculatorApi';
import {
  countDigits,
  formatDisplayValue,
  formatResult,
  MAX_INPUT_DIGITS,
  OPERATION_SYMBOLS,
  parseDisplayNumber,
} from '../utils/format';

export interface CalculatorState {
  currentInput: string;
  storedValue: number | null;
  pendingOp: BinaryOperation | null;
  waitingForOperand: boolean;
  expression: string;
  error: string | null;
  isLoading: boolean;
}

const INITIAL_STATE: CalculatorState = {
  currentInput: '0',
  storedValue: null,
  pendingOp: null,
  waitingForOperand: false,
  expression: '',
  error: null,
  isLoading: false,
};

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

const ERROR_MESSAGES: Record<string, string> = {
  DIVISION_BY_ZERO: "Can't divide by zero",
  NEGATIVE_SQRT: "Can't take square root of a negative",
  DOMAIN_ERROR: 'Result is undefined for these inputs',
  OVERFLOW: 'Result is too large to display',
  NETWORK_ERROR: 'Unable to reach the calculator API',
};

function getErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.code in ERROR_MESSAGES) {
    return ERROR_MESSAGES[err.code];
  }
  if (err instanceof Error && err.message.length > 0) {
    return err.message[0].toUpperCase() + err.message.slice(1);
  }
  return 'Calculation failed. Please try again.';
}

function formatUnaryExpression(op: UnaryOperation, value: number): string {
  const formatted = formatResult(value);
  return op === 'sqrt' ? `√(${formatted}) =` : `${formatted}% =`;
}

export function useCalculator() {
  const [state, setState] = useState<CalculatorState>(INITIAL_STATE);
  const stateRef = useRef<CalculatorState>(INITIAL_STATE);
  const abortRef = useRef<AbortController | null>(null);

  const commit = useCallback((updater: CalculatorState | ((prev: CalculatorState) => CalculatorState)) => {
    const next = typeof updater === 'function' ? updater(stateRef.current) : updater;
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    commit(INITIAL_STATE);
  }, [commit]);

  const inputDigit = useCallback(
    (digit: string) => {
      if (abortRef.current || !/^[0-9]$/.test(digit)) {
        return;
      }
      commit((prev) => {
        if (prev.error) {
          if (prev.pendingOp !== null && prev.storedValue !== null) {
            return {
              ...prev,
              currentInput: digit,
              waitingForOperand: false,
              expression: `${formatResult(prev.storedValue)} ${OPERATION_SYMBOLS[prev.pendingOp]}`,
              error: null,
            };
          }
          return { ...INITIAL_STATE, currentInput: digit };
        }
        if (prev.waitingForOperand) {
          return {
            ...prev,
            currentInput: digit,
            waitingForOperand: false,
            expression: prev.pendingOp ? prev.expression : '',
          };
        }
        if (prev.currentInput === '0') {
          return { ...prev, currentInput: digit };
        }
        if (prev.currentInput === '-0') {
          return { ...prev, currentInput: `-${digit}` };
        }
        if (countDigits(prev.currentInput) >= MAX_INPUT_DIGITS) {
          return prev;
        }
        return { ...prev, currentInput: prev.currentInput + digit };
      });
    },
    [commit],
  );

  const inputDecimal = useCallback(() => {
    if (abortRef.current) {
      return;
    }
    commit((prev) => {
      if (prev.error) {
        if (prev.pendingOp !== null && prev.storedValue !== null) {
          return {
            ...prev,
            currentInput: '0.',
            waitingForOperand: false,
            expression: `${formatResult(prev.storedValue)} ${OPERATION_SYMBOLS[prev.pendingOp]}`,
            error: null,
          };
        }
        return { ...INITIAL_STATE, currentInput: '0.' };
      }
      if (prev.waitingForOperand) {
        return {
          ...prev,
          currentInput: '0.',
          waitingForOperand: false,
          expression: prev.pendingOp ? prev.expression : '',
        };
      }
      if (prev.currentInput.includes('.')) {
        return prev;
      }
      return { ...prev, currentInput: `${prev.currentInput}.` };
    });
  }, [commit]);

  const toggleSign = useCallback(() => {
    if (abortRef.current) {
      return;
    }
    commit((prev) => {
      if (prev.error || prev.currentInput === '0') {
        return prev;
      }
      const nextInput = prev.currentInput.startsWith('-')
        ? prev.currentInput.slice(1)
        : `-${prev.currentInput}`;
      return {
        ...prev,
        currentInput: nextInput,
        waitingForOperand: false,
        expression: prev.pendingOp ? prev.expression : '',
      };
    });
  }, [commit]);

  const backspace = useCallback(() => {
    if (abortRef.current) {
      return;
    }
    commit((prev) => {
      if (prev.error) {
        if (prev.pendingOp !== null && prev.storedValue !== null) {
          return {
            ...prev,
            currentInput: '0',
            waitingForOperand: true,
            expression: `${formatResult(prev.storedValue)} ${OPERATION_SYMBOLS[prev.pendingOp]}`,
            error: null,
          };
        }
        return INITIAL_STATE;
      }
      if (prev.waitingForOperand) {
        return prev;
      }
      const next = prev.currentInput.slice(0, -1);
      if (next === '' || next === '-' || next === '-0') {
        return { ...prev, currentInput: '0' };
      }
      return { ...prev, currentInput: next };
    });
  }, [commit]);

  const pasteValue = useCallback(
    (raw: string) => {
      if (abortRef.current) {
        return;
      }
      const cleaned = raw.trim().replace(/,/g, '');
      const parsed = parseDisplayNumber(cleaned);
      if (parsed === null) {
        return;
      }
      const formatted = formatResult(parsed);
      commit((prev) => {
        if (prev.error && prev.pendingOp !== null && prev.storedValue !== null) {
          return {
            ...prev,
            currentInput: formatted,
            waitingForOperand: false,
            expression: `${formatResult(prev.storedValue)} ${OPERATION_SYMBOLS[prev.pendingOp]}`,
            error: null,
          };
        }
        if (prev.error) {
          return { ...INITIAL_STATE, currentInput: formatted };
        }
        return {
          ...prev,
          currentInput: formatted,
          waitingForOperand: false,
          expression: prev.pendingOp ? prev.expression : '',
        };
      });
    },
    [commit],
  );

  const selectBinaryOp = useCallback(
    async (op: BinaryOperation) => {
      if (abortRef.current) {
        return;
      }
      const curr = stateRef.current;
      if (curr.error) {
        return;
      }

      const value = parseDisplayNumber(curr.currentInput);
      if (value === null) {
        commit((prev) => ({ ...prev, error: 'Enter a valid number first.' }));
        return;
      }

      // Allow switching operators before typing the second operand without an API call.
      if (curr.pendingOp !== null && curr.waitingForOperand && curr.storedValue !== null) {
        commit((prev) => ({
          ...prev,
          pendingOp: op,
          expression: `${formatResult(curr.storedValue!)} ${OPERATION_SYMBOLS[op]}`,
        }));
        return;
      }

      if (curr.storedValue === null || curr.pendingOp === null) {
        commit((prev) => ({
          ...prev,
          storedValue: value,
          pendingOp: op,
          waitingForOperand: true,
          expression: `${formatResult(value)} ${OPERATION_SYMBOLS[op]}`,
        }));
        return;
      }

      // Chained binary calculation: resolve pending operation first, then queue the next one.
      const controller = new AbortController();
      abortRef.current = controller;
      commit((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const result = await calculateBinary(curr.pendingOp, curr.storedValue, value, controller.signal);
        const formatted = formatResult(result);
        abortRef.current = null;
        commit({
          currentInput: formatted,
          storedValue: result,
          pendingOp: op,
          waitingForOperand: true,
          expression: `${formatted} ${OPERATION_SYMBOLS[op]}`,
          error: null,
          isLoading: false,
        });
      } catch (err) {
        if (isAbortError(err)) {
          return;
        }
        abortRef.current = null;
        commit({
          currentInput: curr.currentInput,
          storedValue: curr.storedValue,
          pendingOp: curr.pendingOp,
          waitingForOperand: true,
          expression: `${formatResult(curr.storedValue)} ${OPERATION_SYMBOLS[curr.pendingOp]} ${formatResult(value)} =`,
          error: getErrorMessage(err),
          isLoading: false,
        });
      }
    },
    [commit],
  );

  const evaluate = useCallback(async () => {
    if (abortRef.current) {
      return;
    }
    const curr = stateRef.current;
    if (curr.pendingOp === null || curr.storedValue === null) {
      return;
    }

    const rhs = parseDisplayNumber(curr.currentInput);
    if (rhs === null) {
      commit((prev) => ({ ...prev, error: 'Enter a valid number first.' }));
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const expr = `${formatResult(curr.storedValue)} ${OPERATION_SYMBOLS[curr.pendingOp]} ${formatResult(rhs)} =`;
    commit((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const result = await calculateBinary(curr.pendingOp, curr.storedValue, rhs, controller.signal);
      abortRef.current = null;
      commit({
        currentInput: formatResult(result),
        storedValue: null,
        pendingOp: null,
        waitingForOperand: true,
        expression: expr,
        error: null,
        isLoading: false,
      });
    } catch (err) {
      if (isAbortError(err)) {
        return;
      }
      abortRef.current = null;
      commit({
        currentInput: curr.currentInput,
        storedValue: curr.storedValue,
        pendingOp: curr.pendingOp,
        waitingForOperand: true,
        expression: expr,
        error: getErrorMessage(err),
        isLoading: false,
      });
    }
  }, [commit]);

  const applyUnaryOp = useCallback(
    async (op: UnaryOperation) => {
      if (abortRef.current) {
        return;
      }
      const curr = stateRef.current;
      if (curr.error) {
        return;
      }

      const value = parseDisplayNumber(curr.currentInput);
      if (value === null) {
        commit((prev) => ({ ...prev, error: 'Enter a valid number first.' }));
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      commit((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        let result = await calculateUnary(op, value, controller.signal);
        // Windows Calculator semantics: in + / -, X% means X% of the stored left operand.
        if (
          op === 'percent' &&
          curr.storedValue !== null &&
          (curr.pendingOp === 'add' || curr.pendingOp === 'subtract')
        ) {
          result = await calculateBinary('multiply', curr.storedValue, result, controller.signal);
        }
        const formatted = formatResult(result);
        abortRef.current = null;
        if (curr.pendingOp !== null && curr.storedValue !== null) {
          commit({
            ...curr,
            currentInput: formatted,
            waitingForOperand: false,
            error: null,
            isLoading: false,
          });
        } else {
          commit({
            currentInput: formatted,
            storedValue: null,
            pendingOp: null,
            waitingForOperand: true,
            expression: formatUnaryExpression(op, value),
            error: null,
            isLoading: false,
          });
        }
      } catch (err) {
        if (isAbortError(err)) {
          return;
        }
        abortRef.current = null;
        commit({
          currentInput: curr.currentInput,
          storedValue: curr.storedValue,
          pendingOp: curr.pendingOp,
          waitingForOperand: true,
          expression: formatUnaryExpression(op, value),
          error: getErrorMessage(err),
          isLoading: false,
        });
      }
    },
    [commit],
  );

  return {
    displayValue: formatDisplayValue(state.currentInput),
    rawInput: state.currentInput,
    expression: state.expression,
    activeOp: state.pendingOp,
    error: state.error,
    isLoading: state.isLoading,
    inputDigit,
    inputDecimal,
    toggleSign,
    backspace,
    pasteValue,
    clear,
    selectBinaryOp,
    applyUnaryOp,
    evaluate,
  };
}
