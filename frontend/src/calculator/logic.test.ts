import { describe, expect, it } from 'vitest'
import {
  MAX_INPUT_DIGITS,
  calculationFor,
  displayValue,
  expression,
  initialState,
  reducer,
  type Calculation,
  type CalculatorState,
  type Digit,
  type Key,
} from './logic'

const digit = (d: Digit): Key => ({ type: 'digit', digit: d })
const decimal: Key = { type: 'decimal' }
const toggleSign: Key = { type: 'toggleSign' }
const backspace: Key = { type: 'backspace' }
const clear: Key = { type: 'clear' }
const equals: Key = { type: 'equals' }
const add: Key = { type: 'operator', operator: 'add' }
const subtract: Key = { type: 'operator', operator: 'subtract' }
const multiply: Key = { type: 'operator', operator: 'multiply' }
const divide: Key = { type: 'operator', operator: 'divide' }
const sqrt: Key = { type: 'unary', operation: 'sqrt' }
const percent: Key = { type: 'unary', operation: 'percent' }

/** Keys for typing a number such as "12.5". */
function typed(text: string): Key[] {
  return [...text].map((c) => (c === '.' ? decimal : digit(c as Digit)))
}

/** Applies keys with the reducer only, as the keypad does for keys that need no API call. */
function press(state: CalculatorState, ...keys: Key[]): CalculatorState {
  return keys.reduce(reducer, state)
}

/**
 * Simulates the whole flow, standing in for the backend with plain
 * arithmetic. Only the tests compute here; the app always asks the API.
 */
function fakeApi({ operation, operands: [a, b = 0] }: Calculation): number {
  switch (operation) {
    case 'add': return a + b
    case 'subtract': return a - b
    case 'multiply': return a * b
    case 'divide': return a / b
    case 'power': return a ** b
    case 'sqrt': return Math.sqrt(a)
    case 'percent': return a / 100
  }
}

function run(...keys: Key[]): CalculatorState {
  return keys.reduce((state, key) => {
    const calculation = calculationFor(state, key)
    if (!calculation) {
      return reducer(state, key)
    }
    return reducer(state, { type: 'result', value: fakeApi(calculation), use: calculation.use })
  }, initialState)
}

describe('typing numbers', () => {
  it('starts at 0', () => {
    expect(displayValue(initialState)).toBe('0')
    expect(expression(initialState)).toBe('')
  })

  it('appends digits and replaces a leading zero', () => {
    expect(press(initialState, ...typed('0012')).input).toBe('12')
  })

  it('accepts one decimal point', () => {
    expect(press(initialState, ...typed('1.5.2')).input).toBe('1.52')
  })

  it('starts with "0." when the decimal point comes first', () => {
    expect(press(initialState, ...typed('.5')).input).toBe('0.5')
  })

  it('shows typed input as typed, with trailing zeros and point', () => {
    expect(displayValue(press(initialState, ...typed('1.50')))).toBe('1.50')
    expect(displayValue(press(initialState, ...typed('3.')))).toBe('3.')
  })

  it(`stops at ${MAX_INPUT_DIGITS} digits`, () => {
    const state = press(initialState, ...typed('1234567890.12345678'))
    expect(state.input).toBe('1234567890.12345')
  })

  it('toggles the sign', () => {
    let state = press(initialState, ...typed('5'), toggleSign)
    expect(state.input).toBe('-5')
    state = press(state, toggleSign)
    expect(state.input).toBe('5')
  })

  it('lets a negative number be typed by pressing ± first', () => {
    expect(press(initialState, toggleSign, ...typed('7')).input).toBe('-7')
    expect(press(initialState, toggleSign, ...typed('0.5')).input).toBe('-0.5')
  })

  it('deletes the last character with backspace', () => {
    expect(press(initialState, ...typed('123'), backspace).input).toBe('12')
    expect(press(initialState, ...typed('1.'), backspace).input).toBe('1')
  })

  it('falls back to 0 when backspace removes everything', () => {
    expect(press(initialState, ...typed('7'), backspace).input).toBe('0')
    expect(press(initialState, ...typed('7'), toggleSign, backspace).input).toBe('0')
    expect(press(initialState, backspace).input).toBe('0')
  })

  it('clears everything', () => {
    const state = press(initialState, ...typed('12'), divide, ...typed('4'), clear)
    expect(state).toEqual(initialState)
  })
})

describe('operators', () => {
  it('stores the first operand and shows the pending operation', () => {
    const state = press(initialState, ...typed('12'), divide)
    expect(state.pending).toEqual({ operand: 12, operator: 'divide' })
    expect(expression(state)).toBe('12 ÷')
    expect(displayValue(state)).toBe('12')
  })

  it('starts the second operand on the next digit', () => {
    const state = press(initialState, ...typed('12'), divide, ...typed('4'))
    expect(state.input).toBe('4')
    expect(expression(state)).toBe('12 ÷')
  })

  it('replaces the operator when another one is pressed right away', () => {
    const state = press(initialState, ...typed('12'), divide, multiply)
    expect(state.pending).toEqual({ operand: 12, operator: 'multiply' })
  })

  it('starts a negative second operand with ±', () => {
    const state = press(initialState, ...typed('5'), multiply, toggleSign, ...typed('3'))
    expect(state.input).toBe('-3')
    expect(state.pending).toEqual({ operand: 5, operator: 'multiply' })
  })

  it('does not edit the first operand with backspace after an operator', () => {
    const state = press(initialState, ...typed('12'), divide, backspace)
    expect(state.input).toBe('12')
  })

  it('leaves the state for the API when an operator completes an operation', () => {
    const state = press(initialState, ...typed('12'), divide, ...typed('4'))
    expect(press(state, add)).toEqual(state)
  })
})

describe('calculationFor', () => {
  it('asks for nothing on input keys', () => {
    for (const key of [digit('1'), decimal, toggleSign, backspace, clear]) {
      expect(calculationFor(initialState, key)).toBeNull()
    }
  })

  it('asks for the pending operation on "="', () => {
    const state = press(initialState, ...typed('12'), divide, ...typed('4'))
    expect(calculationFor(state, equals)).toEqual({
      operation: 'divide',
      operands: [12, 4],
      use: { kind: 'final' },
    })
  })

  it('asks for the pending operation when another operator is pressed', () => {
    const state = press(initialState, ...typed('12'), divide, ...typed('4'))
    expect(calculationFor(state, add)).toEqual({
      operation: 'divide',
      operands: [12, 4],
      use: { kind: 'chain', operator: 'add' },
    })
  })

  it('asks for nothing on "=" without a pending operation', () => {
    const state = press(initialState, ...typed('5'))
    expect(calculationFor(state, equals)).toBeNull()
    expect(press(state, equals)).toEqual(state)
  })

  it('asks for nothing on "=" before the second operand is given', () => {
    expect(calculationFor(press(initialState, ...typed('5'), add), equals)).toBeNull()
  })

  it('asks for a unary operation on the number on the display', () => {
    expect(calculationFor(press(initialState, ...typed('25')), percent)).toEqual({
      operation: 'percent',
      operands: [25],
      use: { kind: 'input' },
    })
  })

  it('sends a typed "0." as 0', () => {
    const state = press(initialState, ...typed('1'), divide, ...typed('0.'))
    expect(calculationFor(state, equals)?.operands).toEqual([1, 0])
  })
})

describe('results and errors', () => {
  const pendingDivision = press(initialState, ...typed('1'), divide, ...typed('3'))

  it('shows the final result rounded but keeps full precision', () => {
    const state = reducer(pendingDivision, { type: 'result', value: 1 / 3, use: { kind: 'final' } })
    expect(displayValue(state)).toBe('0.333333333333')
    expect(state.input).toBe(String(1 / 3))
    expect(state.pending).toBeNull()
    expect(expression(state)).toBe('')
  })

  it('makes a chained result the first operand of the next operation', () => {
    const state = reducer(pendingDivision, {
      type: 'result',
      value: 0.5,
      use: { kind: 'chain', operator: 'add' },
    })
    expect(state.pending).toEqual({ operand: 0.5, operator: 'add' })
    expect(expression(state)).toBe('0.5 +')
    expect(state.awaitingOperand).toBe(true)
  })

  it('keeps the pending operation when a unary result replaces the input', () => {
    const state = reducer(pendingDivision, { type: 'result', value: 0.03, use: { kind: 'input' } })
    expect(state.pending).toEqual({ operand: 1, operator: 'divide' })
    expect(displayValue(state)).toBe('0.03')
  })

  it('keeps the input on failure so it can be corrected', () => {
    const state = reducer(pendingDivision, { type: 'failure', message: 'division by zero is not allowed' })
    expect(state.error).toBe('division by zero is not allowed')
    expect(state.input).toBe('3')
    expect(state.pending).toEqual({ operand: 1, operator: 'divide' })
  })

  it('dismisses the error on the next key', () => {
    const failed = reducer(pendingDivision, { type: 'failure', message: 'boom' })
    expect(press(failed, backspace).error).toBeNull()
    expect(press(failed, digit('2')).error).toBeNull()
  })

  it('clears the error when a result arrives', () => {
    const failed = reducer(pendingDivision, { type: 'failure', message: 'boom' })
    expect(reducer(failed, { type: 'result', value: 2, use: { kind: 'final' } }).error).toBeNull()
  })

  it('starts a new number when a digit follows a result', () => {
    const state = press(run(...typed('2'), add, ...typed('3'), equals), ...typed('7'))
    expect(state.input).toBe('7')
  })

  it('does not edit a result with backspace', () => {
    const state = run(...typed('2'), add, ...typed('3'), equals, backspace)
    expect(displayValue(state)).toBe('5')
  })

  it('negates a result with ±', () => {
    const state = run(...typed('2'), add, ...typed('3'), equals, toggleSign)
    expect(displayValue(state)).toBe('-5')
  })
})

describe('whole calculations', () => {
  it.each<[string, Key[], string]>([
    ['12 ÷ 4 =', [...typed('12'), divide, ...typed('4'), equals], '3'],
    ['0.1 + 0.2 =', [...typed('0.1'), add, ...typed('0.2'), equals], '0.3'],
    ['left to right: 12 + 3 × 2 =', [...typed('12'), add, ...typed('3'), multiply, ...typed('2'), equals], '30'],
    ['result as first operand: 2 + 3 = × 4 =', [...typed('2'), add, ...typed('3'), equals, multiply, ...typed('4'), equals], '20'],
    ['25 % =', [...typed('25'), percent], '0.25'],
    ['√ 16', [...typed('16'), sqrt], '4'],
    ['percent as second operand: 50 + 10 % =', [...typed('50'), add, ...typed('10'), percent, equals], '50.1'],
    ['negative operand: 5 × ± 3 =', [...typed('5'), multiply, toggleSign, ...typed('3'), equals], '-15'],
    ['power: 2 xʸ 10 =', [...typed('2'), { type: 'operator', operator: 'power' }, ...typed('10'), equals], '1024'],
    ['subtract below zero: 3 − 5 =', [...typed('3'), subtract, ...typed('5'), equals], '-2'],
  ])('%s', (_name, keys, expected) => {
    expect(displayValue(run(...keys))).toBe(expected)
  })
})
