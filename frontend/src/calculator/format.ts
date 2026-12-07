/** Results are shown with at most this many significant digits. */
export const SIGNIFICANT_DIGITS = 12

/**
 * Formats a number for the display. Rounding to 12 significant digits hides
 * floating-point noise such as 0.1 + 0.2 = 0.30000000000000004. Numbers of
 * 10^12 and above use exponent notation, so that rounded-away digits are not
 * shown as misleading trailing zeros.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return String(value)
  }
  const rounded = Number(value.toPrecision(SIGNIFICANT_DIGITS))
  if (Math.abs(rounded) >= 1e12) {
    return rounded.toExponential()
  }
  return String(rounded) // also turns -0 into "0"
}
