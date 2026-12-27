import { type FieldErrors, isBlank } from '@/lib/validation'
import type { LoginInput, RegisterInput } from './api'

export const ageOn = (birth: Date, today: Date): number => {
  const age = today.getFullYear() - birth.getFullYear()
  const beforeBirthday =
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
  return beforeBirthday ? age - 1 : age
}

/** YYYY-MM-DD in local time; toISOString could shift the day. */
export const formatDate = (date: Date): string => {
  const pad = (n: number, length: number) => String(n).padStart(length, '0')
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`
}

export const parseDate = (value: string): Date | undefined => {
  const [year, month, day] = value.split('-').map(Number)
  return year && month && day ? new Date(year, month - 1, day) : undefined
}

export const validateRegister = (input: RegisterInput, today = new Date()): FieldErrors<RegisterInput> => {
  const errors: FieldErrors<RegisterInput> = {}
  if (isBlank(input.first_name)) errors.first_name = 'Name is required.'
  if (isBlank(input.last_name)) errors.last_name = 'Last name is required.'
  if (isBlank(input.email)) errors.email = 'Email is required.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) errors.email = 'Enter a valid email address.'
  if (isBlank(input.password)) errors.password = 'Password is required.'
  else if ([...input.password].length < 8) errors.password = 'Password must be at least 8 characters.'

  const birth = parseDate(input.date_of_birth)
  if (!birth) errors.date_of_birth = 'Date of birth is required.'
  else if (ageOn(birth, today) < 18) errors.date_of_birth = 'You must be at least 18 years old.'
  return errors
}

export const validateLogin = (input: LoginInput): FieldErrors<LoginInput> => {
  const errors: FieldErrors<LoginInput> = {}
  if (isBlank(input.email)) errors.email = 'Email is required.'
  if (isBlank(input.password)) errors.password = 'Password is required.'
  return errors
}
