import { describe, expect, it, vi } from 'vitest'
import { ApiError, calculate } from './client'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Runs calculate and returns the ApiError it throws. */
async function failure(promise: Promise<number>): Promise<ApiError> {
  const err = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  if (!(err instanceof ApiError)) {
    throw new Error(`expected an ApiError, got ${String(err)}`)
  }
  return err
}

describe('calculate', () => {
  it('POSTs both operands of a binary operation as JSON', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ result: 3 }))

    await expect(calculate('divide', [12, 4], fetchFn)).resolves.toBe(3)

    expect(fetchFn).toHaveBeenCalledOnce()
    const [url, init] = fetchFn.mock.calls[0]
    expect(url).toBe('/api/v1/divide')
    expect(init?.method).toBe('POST')
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(init?.body as string)).toEqual({ a: 12, b: 4 })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('sends no "b" for a unary operation', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ result: 0.25 }))

    await expect(calculate('percent', [25], fetchFn)).resolves.toBe(0.25)

    const body = JSON.parse(fetchFn.mock.calls[0][1]?.body as string)
    expect(body).toEqual({ a: 25 })
    expect(body).not.toHaveProperty('b')
  })

  it('returns a result of 0', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ result: 0 }))
    await expect(calculate('multiply', [0, 5], fetchFn)).resolves.toBe(0)
  })

  it('throws the error code and message the backend sends', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ error: { code: 'division_by_zero', message: 'division by zero is not allowed' } }, 422),
    )

    const err = await failure(calculate('divide', [1, 0], fetchFn))

    expect(err.code).toBe('division_by_zero')
    expect(err.message).toBe('division by zero is not allowed')
  })

  it('reports an error response that is not in the API format', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response('Bad Gateway', { status: 502 }))

    const err = await failure(calculate('add', [1, 2], fetchFn))

    expect(err.code).toBe('http_error')
    expect(err.message).toContain('502')
  })

  it.each([
    ['a non-JSON body', new Response('<html></html>', { status: 200 })],
    ['a body without a result', jsonResponse({ value: 3 })],
    ['a result that is not a number', jsonResponse({ result: '3' })],
    ['a null body', jsonResponse(null)],
  ])('rejects a success response with %s', async (_name, response) => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(response)

    const err = await failure(calculate('add', [1, 2], fetchFn))

    expect(err.code).toBe('invalid_response')
  })

  it('rejects an error response whose error has the wrong shape', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ error: { code: 42 } }, 400))

    const err = await failure(calculate('add', [1, 2], fetchFn))

    expect(err.code).toBe('http_error')
  })

  it('reports a network failure', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'))

    const err = await failure(calculate('add', [1, 2], fetchFn))

    expect(err.code).toBe('network_error')
    expect(err.message).toBe('Could not reach the server.')
  })

  it('reports a timeout', async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'))

    const err = await failure(calculate('add', [1, 2], fetchFn))

    expect(err.code).toBe('timeout')
  })
})
