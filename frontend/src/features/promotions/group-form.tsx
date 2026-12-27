import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormError } from '@/components/form-error'
import { TextField } from '@/components/text-field'
import { TextareaField } from '@/components/textarea-field'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { bindField } from '@/lib/form'
import { descriptionError, type FieldErrors, nameError } from '@/lib/validation'
import { type Group, type GroupInput, groupsQuery, saveGroup } from './api'

const validateGroup = (input: GroupInput) => {
  const errors: FieldErrors<GroupInput> = {}
  const name = nameError(input.name)
  const description = descriptionError(input.description)
  if (name) errors.name = name
  if (description) errors.description = description
  return errors
}

export const GroupForm = ({ group, onDone }: { group?: Group; onDone: () => void }) => {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: saveGroup,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupsQuery.queryKey }),
  })
  const form = useForm({
    defaultValues: { name: group?.name ?? '', description: group?.description ?? '' },
    canSubmitWhenInvalid: true,
    validators: {
      onSubmit: ({ value }) => {
        const fields = validateGroup(value)
        return Object.keys(fields).length > 0 ? { fields } : undefined
      },
    },
    onSubmit: ({ value }) => mutation.mutate({ ...value, id: group?.id }, { onSuccess: onDone }),
  })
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
        <form.Field name="name">
          {(field) => <TextField label="Name" autoComplete="off" {...bindField(field, mutation)} />}
        </form.Field>
        <form.Field name="description">
          {(field) => <TextareaField label="Description (optional)" {...bindField(field, mutation)} />}
        </form.Field>
        <Button type="submit" size="lg" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Save'}
        </Button>
      </FieldGroup>
    </form>
  )
}
