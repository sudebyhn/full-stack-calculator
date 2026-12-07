import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { ApiError, type CalculateFn } from './api/client'

afterEach(cleanup)

function click(...names: string[]) {
  for (const name of names) {
    fireEvent.click(screen.getByRole('button', { name }))
  }
}

const value = () => screen.getByTestId('value').textContent
const expressionLine = () => screen.getByTestId('expression').textContent
const errorText = () => screen.getByRole('alert').textContent

describe('App', () => {
  it('sends the calculation to the API and shows the result', async () => {
    const calculate = vi.fn<CalculateFn>().mockResolvedValue(3)
    render(<App calculate={calculate} />)

    click('1', '2', 'Divide')
    expect(expressionLine()).toBe('12 ÷')
    click('4', 'Equals')

    await waitFor(() => expect(value()).toBe('3'))
    expect(calculate).toHaveBeenCalledExactlyOnceWith('divide', [12, 4])
    expect(expressionLine()).toBe('')
  })

  it('shows results rounded to 12 significant digits', async () => {
    const calculate = vi.fn<CalculateFn>().mockResolvedValue(0.30000000000000004)
    render(<App calculate={calculate} />)

    click('Decimal point', '1', 'Add', 'Decimal point', '2', 'Equals')

    await waitFor(() => expect(value()).toBe('0.3'))
  })

  it('sends a unary operation right away', async () => {
    const calculate = vi.fn<CalculateFn>().mockResolvedValue(0.25)
    render(<App calculate={calculate} />)

    click('2', '5', 'Percent')

    await waitFor(() => expect(value()).toBe('0.25'))
    expect(calculate).toHaveBeenCalledWith('percent', [25])
  })

  it('shows the API error below the display and dismisses it on the next key', async () => {
    const calculate = vi
      .fn<CalculateFn>()
      .mockRejectedValue(new ApiError('division_by_zero', 'division by zero is not allowed'))
    render(<App calculate={calculate} />)

    click('1', 'Divide', '0', 'Equals')

    await waitFor(() => expect(errorText()).toBe('division by zero is not allowed'))
    expect(value()).toBe('0') // input kept so it can be corrected

    click('Backspace')
    expect(errorText()).toBe('')
  })

  it('shows a generic message for unexpected errors', async () => {
    const calculate = vi.fn<CalculateFn>().mockRejectedValue(new Error('bug'))
    render(<App calculate={calculate} />)

    click('9', 'Square root')

    await waitFor(() => expect(errorText()).toBe('Something went wrong.'))
  })

  it('shrinks the font for long numbers', () => {
    render(<App calculate={vi.fn<CalculateFn>()} />)
    const valueClass = () => screen.getByTestId('value').className

    click(...'1234567890')
    expect(valueClass()).toBe('display-value')
    click('1')
    expect(valueClass()).toBe('display-value display-value-medium')
    click(...'2345', 'Toggle sign')
    expect(value()).toBe('-123456789012345')
    expect(valueClass()).toBe('display-value display-value-small')
  })

  it('locks the keypad while a request is in flight', async () => {
    let resolve!: (value: number) => void
    const calculate = vi.fn<CalculateFn>(() => new Promise((r) => (resolve = r)))
    render(<App calculate={calculate} />)

    click('4', 'Square root')

    const keys = screen.getAllByRole('button')
    expect(keys.every((key) => (key as HTMLButtonElement).disabled)).toBe(true)
    click('Square root')
    expect(calculate).toHaveBeenCalledOnce()

    resolve(2)
    await waitFor(() => expect(value()).toBe('2'))
    expect(keys.some((key) => (key as HTMLButtonElement).disabled)).toBe(false)
  })
})
