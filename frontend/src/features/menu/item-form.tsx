import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormError } from '@/components/form-error'
import { TextField } from '@/components/text-field'
import { TextareaField } from '@/components/textarea-field'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { bindField } from '@/lib/form'
import { centsToInput, parseCents } from '@/lib/money'
import { type MenuItem, refreshMenu, saveItem } from './api'
import { type ItemFormValues, validateItem } from './validation'

export const ItemForm = ({ item, onDone }: { item?: MenuItem; onDone: () => void }) => {
  const queryClient = useQueryClient()
  const mutation = useMutation({ mutationFn: saveItem, onSuccess: () => refreshMenu(queryClient) })
  const defaultValues: ItemFormValues = {
    name: item?.name ?? '',
    description: item?.description ?? '',
    price_cents: item ? centsToInput(item.price_cents) : '',
  }
  const form = useForm({
    defaultValues,
    canSubmitWhenInvalid: true,
    validators: {
      onSubmit: ({ value }) => {
        const fields = validateItem(value)
        return Object.keys(fields).length > 0 ? { fields } : undefined
      },
    },
    onSubmit: ({ value }) =>
      // This onSuccess is skipped if the dialog was closed in the meantime.
      mutation.mutate({ ...value, id: item?.id, price_cents: parseCents(value.price_cents)! }, { onSuccess: onDone }),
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
        <form.Field name="price_cents">
          {(field) => (
            <TextField
              label="Price (USD)"
              inputMode="decimal"
              autoComplete="off"
              placeholder="12.50"
              {...bindField(field, mutation)}
            />
          )}
        </form.Field>
        <Button type="submit" size="lg" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Save'}
        </Button>
      </FieldGroup>
    </form>
  )
}
