import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalculateFn } from '../api/client'
import type { Key } from './logic'
import { useCalculator } from './useCalculator'

describe('useCalculator', () => {
  it('ignores a second key press made before React re-renders', async () => {
    let resolve!: (value: number) => void
    const calculate = vi.fn<CalculateFn>(() => new Promise((r) => (resolve = r)))
    const { result } = renderHook(() => useCalculator(calculate))
    const sqrt: Key = { type: 'unary', operation: 'sqrt' }

    // Both presses run in the same tick, like a fast double click.
    await act(async () => {
      void result.current.press(sqrt)
      void result.current.press(sqrt)
    })
    expect(calculate).toHaveBeenCalledOnce()
    expect(result.current.busy).toBe(true)

    await act(async () => resolve(0))
    expect(result.current.busy).toBe(false)
  })
})
