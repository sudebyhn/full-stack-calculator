// Keypad logic as pure functions, independent of React and the network.
//
// The calculator works left to right, without operator precedence:
// "12 + 3 × 2 =" is (12 + 3) × 2. Keys that need a result (an operator that
// completes a pending operation, "=", "√" and "%") do not change the state
// directly: calculationFor says what to ask the API, and the answer comes back
// as a "result" or "failure" action.

import type { BinaryOperation, Operands, Operation, UnaryOperation } from '../api/client'
import { formatNumber } from './format'

/** The longest number, in digits, that can be typed. */
export const MAX_INPUT_DIGITS = 15

export const OPERATOR_SYMBOLS: Record<BinaryOperation, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  power: '^',
}

export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

export type Key =
  | { type: 'digit'; digit: Digit }
  | { type: 'decimal' }
  | { type: 'toggleSign' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'operator'; operator: BinaryOperation }
  | { type: 'equals' }
  | { type: 'unary'; operation: UnaryOperation }

/** How a result from the API is used. */
export type ResultUse =
  | { kind: 'chain'; operator: BinaryOperation } // first operand of the next operation
  | { kind: 'final' } // the answer to "="
  | { kind: 'input' } // replaces the number on the display (√ and %)

export interface Calculation {
  operation: Operation
  operands: Operands
  use: ResultUse
}

export type Action =
  | Key
  | { type: 'result'; value: number; use: ResultUse }
  | { type: 'failure'; message: string }

export interface CalculatorState {
  /** The number on the display: what the user typed, or a result. */
  input: string
  /** The first operand and operator, waiting for the second operand. */
  pending: { operand: number; operator: BinaryOperation } | null
  /** The next digit starts a new number instead of extending input. */
  startNewInput: boolean
  /** An operator was pressed and its second operand is not given yet. */
  awaitingOperand: boolean
  error: string | null
}

export const initialState: CalculatorState = {
  input: '0',
  pending: null,
  startNewInput: false,
  awaitingOperand: false,
  error: null,
}

/** Returns what the API must calculate for key, or null if nothing. */
export function calculationFor(state: CalculatorState, key: Key): Calculation | null {
  const current = Number(state.input)
  const { pending } = state
  const hasSecondOperand = pending !== null && !state.awaitingOperand

  switch (key.type) {
    case 'operator':
      return hasSecondOperand
        ? { operation: pending.operator, operands: [pending.operand, current], use: { kind: 'chain', operator: key.operator } }
        : null
    case 'equals':
      return hasSecondOperand
        ? { operation: pending.operator, operands: [pending.operand, current], use: { kind: 'final' } }
        : null
    case 'unary':
      return { operation: key.operation, operands: [current], use: { kind: 'input' } }
    default:
      return null
  }
}

export function reducer(state: CalculatorState, action: Action): CalculatorState {
  switch (action.type) {
    case 'result':
      return applyResult(state, action.value, action.use)
    case 'failure':
      // Keep the input so the user can correct it, e.g. replace a 0 divisor.
      return { ...state, error: action.message }
  }

  // Any key press dismisses the previous error.
  const s: CalculatorState = { ...state, error: null }
  switch (action.type) {
    case 'digit':
      return enterDigit(s, action.digit)
    case 'decimal':
      return enterDecimal(s)
    case 'toggleSign':
      return toggleSign(s)
    case 'backspace':
      return backspace(s)
    case 'clear':
      return initialState
    case 'operator':
      return chooseOperator(s, action.operator)
    case 'equals':
    case 'unary':
      return s // the API computes these; see calculationFor
  }
}

/** The text for the main line of the display. */
export function displayValue(state: CalculatorState): string {
  // Typed input is shown as typed, so "0." and "1.50" stay visible.
  return state.startNewInput ? formatNumber(Number(state.input)) : state.input
}

/** The pending operation, such as "12 ÷", for the line above the display. */
export function expression(state: CalculatorState): string {
  const { pending } = state
  return pending ? `${formatNumber(pending.operand)} ${OPERATOR_SYMBOLS[pending.operator]}` : ''
}

function enterDigit(s: CalculatorState, digit: Digit): CalculatorState {
  if (s.startNewInput) {
    return { ...s, input: digit, startNewInput: false, awaitingOperand: false }
  }
  if (countDigits(s.input) >= MAX_INPUT_DIGITS) {
    return s
  }
  if (s.input === '0' || s.input === '-0') {
    return { ...s, input: s.input.slice(0, -1) + digit }
  }
  return { ...s, input: s.input + digit }
}

function enterDecimal(s: CalculatorState): CalculatorState {
  if (s.startNewInput) {
    return { ...s, input: '0.', startNewInput: false, awaitingOperand: false }
  }
  if (s.input.includes('.')) {
    return s
  }
  return { ...s, input: s.input + '.' }
}

function toggleSign(s: CalculatorState): CalculatorState {
  if (s.awaitingOperand) {
    // Start typing a negative second operand: "5 × ± 3" is 5 × -3.
    return { ...s, input: '-0', startNewInput: false, awaitingOperand: false }
  }
  const input = s.input.startsWith('-') ? s.input.slice(1) : '-' + s.input
  return { ...s, input }
}

function backspace(s: CalculatorState): CalculatorState {
  if (s.startNewInput) {
    return s // results cannot be edited
  }
  const input = s.input.slice(0, -1)
  return { ...s, input: input === '' || input === '-' ? '0' : input }
}

function chooseOperator(s: CalculatorState, operator: BinaryOperation): CalculatorState {
  if (s.pending && !s.awaitingOperand) {
    return s // the pending operation is calculated first; see calculationFor
  }
  if (s.pending) {
    return { ...s, pending: { ...s.pending, operator } } // change of mind: replace the operator
  }
  return {
    ...s,
    pending: { operand: Number(s.input), operator },
    startNewInput: true,
    awaitingOperand: true,
  }
}

function applyResult(state: CalculatorState, value: number, use: ResultUse): CalculatorState {
  // Keep full precision for further calculations; displayValue rounds.
  const s: CalculatorState = { ...state, input: String(value), startNewInput: true, error: null }
  switch (use.kind) {
    case 'chain':
      return { ...s, pending: { operand: value, operator: use.operator }, awaitingOperand: true }
    case 'final':
      return { ...s, pending: null, awaitingOperand: false }
    case 'input':
      return { ...s, awaitingOperand: false }
  }
}

function countDigits(input: string): number {
  return input.replace(/[^0-9]/g, '').length
}
