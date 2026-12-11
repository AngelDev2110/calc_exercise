import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, calculateBinary, calculateUnary } from './calculatorApi';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('calculatorApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts binary operations and returns the numeric result', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ operation: 'power', result: 256 }));

    const result = await calculateBinary('power', 2, 8);

    expect(result).toBe(256);
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/power',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ a: 2, b: 8 }),
      }),
    );
  });

  it('posts unary operations including explicit zero values', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ operation: 'sqrt', result: 0 }));

    const result = await calculateUnary('sqrt', 0);

    expect(result).toBe(0);
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/sqrt',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ value: 0 }),
      }),
    );
  });

  it('rejects non-finite operands client-side without calling fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(calculateBinary('add', Number.NaN, 1)).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_NUMBER',
      status: 400,
    });
    await expect(calculateUnary('percent', Number.POSITIVE_INFINITY)).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_NUMBER',
      status: 400,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('surfaces structured API errors with code, message, and status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'DIVISION_BY_ZERO',
            message: 'division by zero is not allowed',
          },
        },
        422,
      ),
    );

    await expect(calculateBinary('divide', 10, 0)).rejects.toEqual(
      expect.objectContaining({
        name: 'ApiError',
        code: 'DIVISION_BY_ZERO',
        message: 'division by zero is not allowed',
        status: 422,
      }),
    );
  });

  it('handles non-JSON HTTP error bodies cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html>Bad Gateway</html>', { status: 502 }),
    );

    await expect(calculateBinary('add', 1, 2)).rejects.toEqual(
      expect.objectContaining({
        name: 'ApiError',
        code: 'API_ERROR',
        status: 502,
      }),
    );
  });

  it('wraps network errors in a user-friendly ApiError', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(calculateUnary('sqrt', 9)).rejects.toBeInstanceOf(ApiError);
    await expect(calculateUnary('sqrt', 9)).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      status: 0,
    });
  });

  it('rethrows AbortError directly without wrapping as NETWORK_ERROR', async () => {
    const abortErr = new DOMException('The operation was aborted.', 'AbortError');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(abortErr);

    await expect(calculateBinary('add', 1, 2)).rejects.toBe(abortErr);
  });

  it('rejects malformed 200 responses that lack a finite numeric result', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ operation: 'add', result: 'not-a-number' }),
    );

    await expect(calculateBinary('add', 1, 2)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 200,
    });
  });
});
