import { expect, test } from 'vitest'
import { safeRedirect } from './api'
import { ageOn, formatDate, parseDate, validateLogin, validateRegister } from './validation'

const date = (value: string) => parseDate(value)!
const valid = {
  first_name: 'Ana',
  last_name: 'Díaz',
  email: 'ana@example.com',
  password: 'correct horse',
  date_of_birth: '1990-01-01',
}

test.each([
  ['2008-06-15', '2026-06-14', 17],
  ['2008-06-15', '2026-06-15', 18],
  ['2008-06-15', '2026-07-01', 18],
  ['2008-02-29', '2026-02-28', 17],
  ['2008-02-29', '2026-03-01', 18],
])('someone born %s is on %s aged %i', (birth, today, age) => {
  expect(ageOn(date(birth), date(today))).toBe(age)
})

test('dates keep their day', () => {
  expect(formatDate(new Date(1990, 0, 1, 23, 59))).toBe('1990-01-01')
  expect(formatDate(date('2008-02-29'))).toBe('2008-02-29')
})

test('accepts a valid registration', () => expect(validateRegister(valid)).toEqual({}))

test('refuses blank fields', () => {
  const blank = { first_name: '  ', last_name: '\u200b', email: ' ', password: '        ', date_of_birth: '' }
  expect(Object.keys(validateRegister(blank)).sort()).toEqual(Object.keys(valid).sort())
  expect(Object.keys(validateLogin({ email: ' ', password: '' }))).toEqual(['email', 'password'])
})

test('refuses people under 18', () => {
  const input = { ...valid, date_of_birth: '2008-06-16' }
  expect(validateRegister(input, date('2026-06-15')).date_of_birth).toMatch(/at least 18/)
  expect(validateRegister(input, date('2026-06-16'))).toEqual({})
})

test('redirects stay inside the app', () => {
  expect(safeRedirect('/admin?x=1')).toBe('/admin?x=1')
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'admin', 5, undefined])
    expect(safeRedirect(bad)).toBeUndefined()
})
