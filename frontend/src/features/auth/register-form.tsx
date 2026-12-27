import { useForm } from '@tanstack/react-form'
import { useMutation } from '@tanstack/react-query'
import { DateField } from '@/components/date-field'
import { FormError } from '@/components/form-error'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { ApiError } from '@/lib/api'
import { register, type RegisterInput, type User } from './api'
import { formatDate, parseDate, validateRegister } from './validation'

const empty: RegisterInput = { first_name: '', last_name: '', date_of_birth: '', email: '', password: '' }

const textFields = [
  { name: 'first_name', label: 'Name', autoComplete: 'given-name', maxLength: 100 },
  { name: 'last_name', label: 'Last name', autoComplete: 'family-name', maxLength: 100 },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', maxLength: 254 },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    maxLength: 128,
    description: 'At least 8 characters.',
  },
] as const

export const RegisterForm = ({ onSuccess }: { onSuccess: (user: User) => void | Promise<void> }) => {
  const mutation = useMutation({ mutationFn: register, onSuccess })
  const form = useForm({
    defaultValues: empty,
    // Let people submit again after fixing an error.
    canSubmitWhenInvalid: true,
    validators: {
      onSubmit: ({ value }) => {
        const fields = validateRegister(value)
        return Object.keys(fields).length > 0 ? { fields } : undefined
      },
    },
    onSubmit: ({ value }) => mutation.mutate(value),
  })
  const today = new Date()
  const serverErrors = mutation.error instanceof ApiError ? mutation.error.fields : {}

  const textField = ({ name, ...props }: (typeof textFields)[number]) => (
    <form.Field key={name} name={name}>
      {(field) => (
        <TextField
          id={name}
          name={name}
          value={field.state.value}
          error={field.state.meta.errors.map(String)[0] ?? serverErrors[name]}
          onBlur={field.handleBlur}
          onValueChange={(value) => {
            mutation.reset()
            field.handleChange(value)
          }}
          {...props}
        />
      )}
    </form.Field>
  )

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!mutation.isPending) form.handleSubmit()
      }}
    >
      <FieldGroup>
        <FormError error={mutation.error} />
        {textFields.slice(0, 2).map(textField)}
        <form.Field name="date_of_birth">
          {(field) => (
            <DateField
              id="date_of_birth"
              label="Date of birth"
              value={parseDate(field.state.value)}
              error={field.state.meta.errors.map(String)[0] ?? serverErrors.date_of_birth}
              startMonth={new Date(1900, 0)}
              endMonth={today}
              defaultMonth={new Date(2000, 0)}
              disabled={{ after: today }}
              onValueChange={(date) => {
                mutation.reset()
                field.handleChange(formatDate(date))
              }}
            />
          )}
        </form.Field>
        {textFields.slice(2).map(textField)}
        <Button type="submit" size="lg" disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </FieldGroup>
    </form>
  )
}
