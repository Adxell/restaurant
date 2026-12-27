import { useForm } from '@tanstack/react-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FormError } from '@/components/form-error'
import { TextField } from '@/components/text-field'
import { TextareaField } from '@/components/textarea-field'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { bindField } from '@/lib/form'
import { centsToInput, formatCents, parseCents } from '@/lib/money'
import { adminItemsQuery, type Combo, refreshMenu, saveCombo } from './api'
import { type ChosenItems, ItemChecklist } from './item-checklist'
import { type ComboFormValues, validateCombo } from './validation'

export const ComboForm = ({ combo, onDone }: { combo?: Combo; onDone: () => void }) => {
  const queryClient = useQueryClient()
  const mutation = useMutation({ mutationFn: saveCombo, onSuccess: () => refreshMenu(queryClient) })
  const defaultValues: ComboFormValues = {
    name: combo?.name ?? '',
    description: combo?.description ?? '',
    price_cents: combo ? centsToInput(combo.price_cents) : '',
    items: Object.fromEntries(combo?.items.map((item) => [item.menu_item_id, item.quantity]) ?? []),
  }
  const form = useForm({
    defaultValues,
    canSubmitWhenInvalid: true,
    validators: {
      onSubmit: ({ value }) => {
        const fields = validateCombo(value)
        return Object.keys(fields).length > 0 ? { fields } : undefined
      },
    },
    onSubmit: ({ value }) =>
      mutation.mutate(
        {
          ...value,
          id: combo?.id,
          price_cents: parseCents(value.price_cents)!,
          items: Object.entries(value.items).map(([id, quantity]) => ({ menu_item_id: Number(id), quantity })),
        },
        { onSuccess: onDone },
      ),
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
        <form.Field name="items">
          {(field) => (
            <div className="space-y-2">
              <ItemChecklist label="Items" quantities {...bindField(field, mutation)} />
              <SeparatePrice items={field.state.value} />
            </div>
          )}
        </form.Field>
        <form.Field name="price_cents">
          {(field) => (
            <TextField
              label="Combo price (USD)"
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

const SeparatePrice = ({ items }: { items: ChosenItems }) => {
  const menu = useQuery(adminItemsQuery).data?.items ?? []
  const cents = menu.reduce((sum, item) => sum + item.price_cents * (items[item.id] ?? 0), 0)
  if (cents === 0) return null
  return <p className="text-sm text-muted-foreground">Bought separately: {formatCents(cents)}</p>
}
