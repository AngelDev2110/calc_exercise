import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCalculator } from './useCalculator';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('useCalculator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles digit entry, leading zeros, decimal guards, and 15-digit limit', () => {
    const { result } = renderHook(() => useCalculator());

    expect(result.current.displayValue).toBe('0');

    act(() => {
      result.current.inputDigit('a'); // ignored non-digit
      result.current.inputDigit('0');
      result.current.inputDigit('5');
      result.current.inputDecimal();
      result.current.inputDecimal(); // ignored duplicate decimal
      result.current.inputDigit('2');
    });
    expect(result.current.displayValue).toBe('5.2');

    act(() => {
      result.current.clear();
      for (let i = 0; i < 20; i++) {
        result.current.inputDigit('9');
      }
    });
    expect(result.current.rawInput).toHaveLength(15);
  });

  it('handles sign toggle and backspace edge cases', () => {
    const { result } = renderHook(() => useCalculator());

    // Zero stays unsigned
    act(() => result.current.toggleSign());
    expect(result.current.displayValue).toBe('0');

    act(() => {
      result.current.inputDigit('4');
      result.current.inputDigit('2');
      result.current.toggleSign();
    });
    expect(result.current.displayValue).toBe('-42');

    act(() => result.current.toggleSign());
    expect(result.current.displayValue).toBe('42');

    act(() => {
      result.current.toggleSign();
      result.current.backspace();
    });
    expect(result.current.displayValue).toBe('-4');

    act(() => result.current.backspace());
    expect(result.current.displayValue).toBe('0');
  });

  it('switches pending binary operators without calling the API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { result } = renderHook(() => useCalculator());

    act(() => {
      result.current.inputDigit('8');
    });
    await act(async () => {
      await result.current.selectBinaryOp('add');
      await result.current.selectBinaryOp('multiply');
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.current.activeOp).toBe('multiply');
    expect(result.current.expression).toBe('8 ×');
  });

  it('evaluates binary and chained binary operations via the API', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ operation: 'add', result: 5 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'multiply', result: 20 }));

    const { result } = renderHook(() => useCalculator());

    act(() => result.current.inputDigit('2'));
    await act(async () => {
      await result.current.selectBinaryOp('add');
    });
    act(() => result.current.inputDigit('3'));
    await act(async () => {
      await result.current.selectBinaryOp('multiply');
    });

    expect(result.current.displayValue).toBe('5');
    expect(result.current.expression).toBe('5 ×');
    expect(result.current.activeOp).toBe('multiply');

    act(() => result.current.inputDigit('4'));
    await act(async () => {
      await result.current.evaluate();
    });

    expect(result.current.displayValue).toBe('20');
    expect(result.current.expression).toBe('5 × 4 =');
    expect(result.current.activeOp).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('supports standalone and mid-expression unary operations (sqrt and percent)', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ operation: 'percent', result: 0.5 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'sqrt', result: 3 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'add', result: 13 }));

    const { result } = renderHook(() => useCalculator());

    // Standalone 50%
    act(() => {
      result.current.inputDigit('5');
      result.current.inputDigit('0');
    });
    await act(async () => {
      await result.current.applyUnaryOp('percent');
    });
    expect(result.current.displayValue).toBe('0.5');
    expect(result.current.expression).toBe('50% =');

    // Mid-expression: 10 + √(9) = 13
    act(() => {
      result.current.inputDigit('1');
      result.current.inputDigit('0');
    });
    await act(async () => {
      await result.current.selectBinaryOp('add');
    });
    act(() => result.current.inputDigit('9'));
    await act(async () => {
      await result.current.applyUnaryOp('sqrt');
    });
    expect(result.current.displayValue).toBe('3');
    expect(result.current.activeOp).toBe('add');

    await act(async () => {
      await result.current.evaluate();
    });
    expect(result.current.displayValue).toBe('13');
    expect(result.current.expression).toBe('10 + 3 =');
  });

  it('displays plain-language API errors and preserves pending operands for edit/retry recovery', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { code: 'DIVISION_BY_ZERO', message: 'division by zero is not allowed' } },
          422,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ operation: 'divide', result: 3 }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: {
              code: 'NEGATIVE_SQRT',
              message: 'square root of a negative number is not allowed',
            },
          },
          422,
        ),
      );

    const { result } = renderHook(() => useCalculator());

    act(() => result.current.inputDigit('9'));
    await act(async () => {
      await result.current.selectBinaryOp('divide');
    });
    act(() => result.current.inputDigit('0'));
    await act(async () => {
      await result.current.evaluate();
    });

    expect(result.current.error).toBe("Can't divide by zero");
    expect(result.current.expression).toBe('9 ÷ 0 =');
    expect(result.current.activeOp).toBe('divide');

    // Recover by typing a new divisor and evaluating without losing "9 ÷"
    act(() => result.current.inputDigit('3'));
    expect(result.current.error).toBeNull();
    expect(result.current.displayValue).toBe('3');
    expect(result.current.expression).toBe('9 ÷');

    await act(async () => {
      await result.current.evaluate();
    });
    expect(result.current.displayValue).toBe('3');
    expect(result.current.expression).toBe('9 ÷ 3 =');

    // Negative sqrt error, then recover via decimal
    act(() => result.current.toggleSign());
    await act(async () => {
      await result.current.applyUnaryOp('sqrt');
    });
    expect(result.current.error).toBe("Can't take square root of a negative");

    act(() => result.current.inputDecimal());
    expect(result.current.error).toBeNull();
    expect(result.current.displayValue).toBe('0.');
  });

  it('handles chained operation failure and backspace recovery from error state', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { code: 'DIVISION_BY_ZERO', message: 'division by zero is not allowed' } },
          422,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ operation: 'divide', result: 2.5 }));

    const { result } = renderHook(() => useCalculator());

    act(() => result.current.inputDigit('5'));
    await act(async () => {
      await result.current.selectBinaryOp('divide');
    });
    act(() => result.current.inputDigit('0'));
    await act(async () => {
      await result.current.selectBinaryOp('add');
    });

    expect(result.current.error).toBe("Can't divide by zero");
    expect(result.current.activeOp).toBe('divide');

    // Backspace clears the error while preserving "5 ÷" so user can enter a valid divisor
    act(() => result.current.backspace());
    expect(result.current.error).toBeNull();
    expect(result.current.displayValue).toBe('0');
    expect(result.current.expression).toBe('5 ÷');

    act(() => result.current.inputDigit('2'));
    await act(async () => {
      await result.current.evaluate();
    });
    expect(result.current.displayValue).toBe('2.5');
  });

  it('locks duplicate input while a request is in flight and aborts cleanly on clear', async () => {
    let capturedSignal: AbortSignal | undefined;
    let rejectRequest!: (err: unknown) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        rejectRequest = reject;
      });
    });

    const { result } = renderHook(() => useCalculator());

    act(() => result.current.inputDigit('2'));
    await act(async () => {
      await result.current.selectBinaryOp('add');
    });
    act(() => result.current.inputDigit('3'));

    // Start in-flight calculation
    let evalPromise!: Promise<void>;
    act(() => {
      evalPromise = result.current.evaluate();
    });

    expect(result.current.isLoading).toBe(true);

    // Input during in-flight request is ignored
    act(() => {
      result.current.inputDigit('9');
      result.current.inputDecimal();
      result.current.toggleSign();
      result.current.backspace();
    });
    expect(result.current.displayValue).toBe('3');

    // Clear aborts the request and resets state cleanly
    act(() => {
      result.current.clear();
    });
    expect(capturedSignal?.aborted).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.displayValue).toBe('0');

    // Late AbortError rejection does not set an error banner
    await act(async () => {
      rejectRequest(new DOMException('Aborted', 'AbortError'));
      await evalPromise;
    });
    expect(result.current.error).toBeNull();
  });

  it('pastes valid comma-formatted numbers and ignores non-numeric text', () => {
    const { result } = renderHook(() => useCalculator());

    act(() => result.current.pasteValue(' 1,234.5 '));
    expect(result.current.displayValue).toBe('1,234.5');
    expect(result.current.rawInput).toBe('1234.5');

    act(() => result.current.pasteValue('not-a-number'));
    expect(result.current.displayValue).toBe('1,234.5');
  });

  it('applies Windows Calculator percentage semantics for add/subtract vs multiply', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      // 100 + 50% => percent(50)=0.5, multiply(100,0.5)=50, add(100,50)=150
      .mockResolvedValueOnce(jsonResponse({ operation: 'percent', result: 0.5 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'multiply', result: 50 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'add', result: 150 }))
      // 200 * 50% => percent(50)=0.5, multiply(200,0.5)=100 (no extra base multiply)
      .mockResolvedValueOnce(jsonResponse({ operation: 'percent', result: 0.5 }))
      .mockResolvedValueOnce(jsonResponse({ operation: 'multiply', result: 100 }));

    const { result } = renderHook(() => useCalculator());

    act(() => result.current.pasteValue('100'));
    await act(async () => {
      await result.current.selectBinaryOp('add');
    });
    act(() => result.current.pasteValue('50'));
    await act(async () => {
      await result.current.applyUnaryOp('percent');
    });
    expect(result.current.displayValue).toBe('50');
    expect(result.current.expression).toBe('100 +');

    await act(async () => {
      await result.current.evaluate();
    });
    expect(result.current.displayValue).toBe('150');
    expect(result.current.expression).toBe('100 + 50 =');

    act(() => result.current.pasteValue('200'));
    await act(async () => {
      await result.current.selectBinaryOp('multiply');
    });
    act(() => result.current.pasteValue('50'));
    await act(async () => {
      await result.current.applyUnaryOp('percent');
    });
    expect(result.current.displayValue).toBe('0.5');

    await act(async () => {
      await result.current.evaluate();
    });
    expect(result.current.displayValue).toBe('100');
    expect(fetchSpy).toHaveBeenCalledTimes(5);
  });
});
