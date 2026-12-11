export type BinaryOperation = 'add' | 'subtract' | 'multiply' | 'divide' | 'power';
export type UnaryOperation = 'sqrt' | 'percent';
export type Operation = BinaryOperation | UnaryOperation;

interface CalcSuccessResponse {
  operation: Operation;
  result: number;
}

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export function calculateBinary(
  operation: BinaryOperation,
  a: number,
  b: number,
  signal?: AbortSignal,
): Promise<number> {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return Promise.reject(new ApiError('Inputs must be finite numbers.', 'INVALID_NUMBER', 400));
  }
  return postCalculation(operation, { a, b }, signal);
}

export function calculateUnary(
  operation: UnaryOperation,
  value: number,
  signal?: AbortSignal,
): Promise<number> {
  if (!Number.isFinite(value)) {
    return Promise.reject(new ApiError('Input must be a finite number.', 'INVALID_NUMBER', 400));
  }
  return postCalculation(operation, { value }, signal);
}

async function postCalculation(
  operation: Operation,
  body: Record<string, number>,
  signal?: AbortSignal,
): Promise<number> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/v1/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the calculator API. Make sure the backend server is running.',
      'NETWORK_ERROR',
      0,
    );
  }

  let data: CalcSuccessResponse | ApiErrorPayload | null = null;
  try {
    data = (await response.json()) as CalcSuccessResponse | ApiErrorPayload;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errPayload = data as ApiErrorPayload | null;
    const code = errPayload?.error?.code ?? 'API_ERROR';
    const message = errPayload?.error?.message ?? `Request failed with status ${response.status}.`;
    throw new ApiError(message, code, response.status);
  }

  const result = (data as CalcSuccessResponse | null)?.result;
  if (typeof result !== 'number' || !Number.isFinite(result)) {
    throw new ApiError('Received an invalid response from the calculator API.', 'INVALID_RESPONSE', response.status);
  }
  return result;
}
