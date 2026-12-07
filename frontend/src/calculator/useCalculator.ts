import { useReducer, useRef, useState } from 'react'
import { ApiError, type CalculateFn } from '../api/client'
import { calculationFor, initialState, reducer, type Key } from './logic'

/**
 * Connects the keypad logic to the API. calculate is a parameter so tests
 * can pass a fake one.
 */
export function useCalculator(calculate: CalculateFn) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [busy, setBusy] = useState(false)
  // A ref, not state, guards against a second key press before React re-renders.
  const busyRef = useRef(false)

  async function press(key: Key) {
    if (busyRef.current) {
      return
    }
    const calculation = calculationFor(state, key)
    if (!calculation) {
      dispatch(key)
      return
    }

    busyRef.current = true
    setBusy(true)
    try {
      const value = await calculate(calculation.operation, calculation.operands)
      dispatch({ type: 'result', value, use: calculation.use })
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Something went wrong.'
      dispatch({ type: 'failure', message })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return { state, busy, press }
}
