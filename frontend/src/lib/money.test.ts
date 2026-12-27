import { expect, test } from 'vitest'
import { centsToInput, formatCents, parseCents } from './money'

test('formats cents', () => {
  expect(formatCents(1050)).toBe('$10.50')
  expect(formatCents(123456789)).toBe('$1,234,567.89')
  expect(centsToInput(5)).toBe('0.05')
  expect(centsToInput(1200)).toBe('12.00')
})

test.each([
  ['12', 1200],
  ['12.5', 1250],
  [' $12.05 ', 1205],
  ['0.29', 29],
  ['1.15', 115], // 1.15 * 100 is 114.99999999999999
])('reads %j', (text, cents) => expect(parseCents(text)).toBe(cents))

test.each(['', ' ', 'abc', '12.345', '12,50', '1,200', '-5', '1e3', '12.', '.5', 'Infinity'])('refuses %j', (text) =>
  expect(parseCents(text)).toBeUndefined(),
)

test('editing a price keeps its value', () => {
  for (let cents = 1; cents < 20_000; cents++) {
    if (parseCents(centsToInput(cents)) !== cents) throw new Error(`changed ${cents}`)
  }
})
