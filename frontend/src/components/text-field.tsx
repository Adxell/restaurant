import type { ComponentProps } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type Props = Omit<ComponentProps<typeof Input>, 'onChange'> & {
  id: string
  label: string
  description?: string
  error?: string
  onValueChange: (value: string) => void
}

export const TextField = ({ id, label, description, error, onValueChange, ...input }: Props) => {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : description ? `${id}-description` : undefined}
        onChange={(e) => onValueChange(e.target.value)}
        {...input}
      />
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : (
        description && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
      )}
    </Field>
  )
}
