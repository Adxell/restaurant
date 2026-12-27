import { Field, FieldError, FieldLabel } from '@/components/ui/field'

type Props<T extends string> = {
  id: string
  label: string
  value: T
  options: { value: T; label: string }[]
  error?: string
  onBlur: () => void
  onValueChange: (value: T) => void
}

export const SelectField = <T extends string>({ id, label, options, error, onValueChange, ...input }: Props<T>) => {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        className="h-8 w-full rounded-lg border border-input bg-background px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onValueChange(e.target.value as T)}
        {...input}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
