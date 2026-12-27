import { ApiError } from './api'

type FormField<T> = {
  name: string
  state: { value: T; meta: { errors: unknown[] } }
  handleBlur: () => void
  handleChange: (value: T) => void
}

export const bindField = <T>(field: FormField<T>, mutation: { error: Error | null; reset: () => void }) => {
  const serverError = mutation.error instanceof ApiError ? mutation.error.fields[field.name] : undefined
  return {
    id: `field-${field.name}`,
    value: field.state.value,
    error: field.state.meta.errors.map(String)[0] ?? serverError,
    onBlur: field.handleBlur,
    onValueChange: (value: T) => {
      mutation.reset()
      field.handleChange(value)
    },
  }
}
