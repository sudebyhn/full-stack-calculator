import type { Key } from '../calculator/logic'

interface KeyDef {
  label: string
  name: string // accessible name
  key: Key
  variant: 'digit' | 'function' | 'operator' | 'equals'
}

const digit = (d: Extract<Key, { type: 'digit' }>['digit']): KeyDef => ({
  label: d,
  name: d,
  key: { type: 'digit', digit: d },
  variant: 'digit',
})

// Listed row by row for a four-column grid; "=" spans the last three columns.
const KEYS: KeyDef[] = [
  { label: 'C', name: 'Clear', key: { type: 'clear' }, variant: 'function' },
  { label: '⌫', name: 'Backspace', key: { type: 'backspace' }, variant: 'function' },
  { label: '√', name: 'Square root', key: { type: 'unary', operation: 'sqrt' }, variant: 'function' },
  { label: '%', name: 'Percent', key: { type: 'unary', operation: 'percent' }, variant: 'function' },
  digit('7'),
  digit('8'),
  digit('9'),
  { label: '÷', name: 'Divide', key: { type: 'operator', operator: 'divide' }, variant: 'operator' },
  digit('4'),
  digit('5'),
  digit('6'),
  { label: '×', name: 'Multiply', key: { type: 'operator', operator: 'multiply' }, variant: 'operator' },
  digit('1'),
  digit('2'),
  digit('3'),
  { label: '−', name: 'Subtract', key: { type: 'operator', operator: 'subtract' }, variant: 'operator' },
  { label: '±', name: 'Toggle sign', key: { type: 'toggleSign' }, variant: 'digit' },
  digit('0'),
  { label: '.', name: 'Decimal point', key: { type: 'decimal' }, variant: 'digit' },
  { label: '+', name: 'Add', key: { type: 'operator', operator: 'add' }, variant: 'operator' },
  { label: 'xʸ', name: 'Power', key: { type: 'operator', operator: 'power' }, variant: 'operator' },
  { label: '=', name: 'Equals', key: { type: 'equals' }, variant: 'equals' },
]

interface KeypadProps {
  onPress: (key: Key) => void
  disabled: boolean
}

export function Keypad({ onPress, disabled }: KeypadProps) {
  return (
    <div className="keypad">
      {KEYS.map((def) => (
        <button
          key={def.name}
          type="button"
          className={`key key-${def.variant}`}
          aria-label={def.name}
          disabled={disabled}
          onClick={() => onPress(def.key)}
        >
          {def.label}
        </button>
      ))}
    </div>
  )
}
