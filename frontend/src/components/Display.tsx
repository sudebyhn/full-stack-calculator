interface DisplayProps {
  expression: string
  value: string
  error: string | null
}

/** Long numbers get a smaller font so they stay on one line on narrow screens. */
function valueSizeClass(value: string): string {
  if (value.length > 14) {
    return 'display-value-small'
  }
  if (value.length > 10) {
    return 'display-value-medium'
  }
  return ''
}

export function Display({ expression, value, error }: DisplayProps) {
  return (
    <>
      <div className="display">
        <div className="display-expression" data-testid="expression">
          {expression}
        </div>
        <output
          className={`display-value ${valueSizeClass(value)}`.trim()}
          aria-live="polite"
          data-testid="value"
        >
          {value}
        </output>
      </div>
      <p className="error" role="alert">
        {error}
      </p>
    </>
  )
}
