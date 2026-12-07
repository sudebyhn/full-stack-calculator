// Client for the calculator REST API. The frontend never computes results
// itself: every operation goes through this module.

export type BinaryOperation = 'add' | 'subtract' | 'multiply' | 'divide' | 'power'
export type UnaryOperation = 'sqrt' | 'percent'
export type Operation = BinaryOperation | UnaryOperation

export type Operands = [a: number] | [a: number, b: number]

export type CalculateFn = (operation: Operation, operands: Operands) => Promise<number>

const REQUEST_TIMEOUT_MS = 10_000

/** An error to show to the user, with the backend's error code when there is one. */
export class ApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

/**
 * Asks the backend to run an operation and returns its result.
 * It throws an ApiError for every failure: network, timeout, or an error response.
 */
export async function calculate(
  operation: Operation,
  operands: Operands,
  fetchFn: typeof fetch = fetch,
): Promise<number> {
  const [a, b] = operands
  const body = operands.length === 2 ? { a, b } : { a }

  let response: Response
  try {
    response = await fetchFn(`/api/v1/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (err) {
    if (isTimeout(err)) {
      throw new ApiError('timeout', 'The server took too long to respond.')
    }
    throw new ApiError('network_error', 'Could not reach the server.')
  }

  const data: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    if (isErrorBody(data)) {
      throw new ApiError(data.error.code, data.error.message)
    }
    throw new ApiError('http_error', `The server responded with status ${response.status}.`)
  }
  if (isResultBody(data)) {
    return data.result
  }
  throw new ApiError('invalid_response', 'The server sent an unexpected response.')
}

function isTimeout(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'TimeoutError'
}

function isResultBody(data: unknown): data is { result: number } {
  return (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as { result?: unknown }).result === 'number'
  )
}

function isErrorBody(data: unknown): data is { error: { code: string; message: string } } {
  if (typeof data !== 'object' || data === null) {
    return false
  }
  const error = (data as { error?: unknown }).error
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { message?: unknown }).message === 'string'
  )
}
