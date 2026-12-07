import { describe, expect, it } from 'vitest'
import { formatNumber } from './format'

describe('formatNumber', () => {
  it.each([
    [0, '0'],
    [-0, '0'],
    [3, '3'],
    [-12, '-12'],
    [0.25, '0.25'],
    [1.5, '1.5'],
    // floating-point noise is rounded away
    [0.1 + 0.2, '0.3'],
    [1.1 * 3, '3.3'],
    [-0.30000000000000004, '-0.3'],
    // 12 significant digits
    [1 / 3, '0.333333333333'],
    [2 / 3, '0.666666666667'],
    [123456.7890123456, '123456.789012'],
    [999999999999, '999999999999'],
    // 10^12 and above use exponent notation instead of fake trailing zeros
    [1e12, '1e+12'],
    [123456789012345, '1.23456789012e+14'],
    [-123456789012345, '-1.23456789012e+14'],
    [999999999999.9, '1e+12'],
    [1.7976931348623157e308, '1.79769313486e+308'],
    // small numbers
    [0.000001, '0.000001'],
    [0.0000001, '1e-7'],
    [1.234567890123456e-10, '1.23456789012e-10'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatNumber(value)).toBe(expected)
  })

  it('shows non-finite values as they are', () => {
    expect(formatNumber(Infinity)).toBe('Infinity')
    expect(formatNumber(NaN)).toBe('NaN')
  })
})
