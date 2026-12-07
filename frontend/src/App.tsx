import { calculate as apiCalculate, type CalculateFn } from './api/client'
import { displayValue, expression } from './calculator/logic'
import { useCalculator } from './calculator/useCalculator'
import { Display } from './components/Display'
import { Keypad } from './components/Keypad'

interface AppProps {
  /** Replaced in tests; the real one calls the backend. */
  calculate?: CalculateFn
}

export default function App({ calculate = apiCalculate }: AppProps) {
  const { state, busy, press } = useCalculator(calculate)

  return (
    <main className="calculator" aria-busy={busy}>
      <h1 className="visually-hidden">Calculator</h1>
      <Display expression={expression(state)} value={displayValue(state)} error={state.error} />
      <Keypad onPress={(key) => void press(key)} disabled={busy} />
    </main>
  )
}
