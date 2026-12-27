import { useForm } from '@tanstack/react-form'
import { useMutation } from '@tanstack/react-query'
import { FormError } from '@/components/form-error'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { ApiError } from '@/lib/api'
import { login, type LoginInput, type User } from './api'
import { validateLogin } from './validation'

const empty: LoginInput = { email: '', password: '' }

const textFields = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
] as const

export const LoginForm = ({ onSuccess }: { onSuccess: (user: User) => void | Promise<void> }) => {
  const mutation = useMutation({ mutationFn: login, onSuccess })
  const form = useForm({
    defaultValues: empty,
    canSubmitWhenInvalid: true,
    validators: {
      onSubmit: ({ value }) => {
        const fields = validateLogin(value)
        return Object.keys(fields).length > 0 ? { fields } : undefined
      },
    },
    onSubmit: ({ value }) => mutation.mutate(value),
  })
  const serverErrors = mutation.error instanceof ApiError ? mutation.error.fields : {}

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
        {textFields.map(({ name, ...props }) => (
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
        ))}
        <Button type="submit" size="lg" disabled={mutation.isPending}>
          {mutation.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </FieldGroup>
    </form>
  )
}
