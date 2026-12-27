import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormError } from '@/components/form-error'
import { SelectField } from '@/components/select-field'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { refreshMenu } from '@/features/menu/api'
import { ItemChecklist } from '@/features/menu/item-checklist'
import { bindField } from '@/lib/form'
import { centsToInput } from '@/lib/money'
import { type DiscountType, type Group, type Promotion, savePromotion } from './api'
import { parseDiscount, type PromotionFormValues, validatePromotion } from './validation'

const discountTypes: { value: DiscountType; label: string }[] = [
  { value: 'percent', label: 'Percentage' },
  { value: 'fixed', label: 'Fixed amount' },
]

type Props = { promotion?: Promotion; groups: Group[]; timeZone: string; onDone: () => void }

export const PromotionForm = ({ promotion, groups, timeZone, onDone }: Props) => {
  const queryClient = useQueryClient()
  const mutation = useMutation({ mutationFn: savePromotion, onSuccess: () => refreshMenu(queryClient) })
  const defaultValues: PromotionFormValues = {
    group_id: String(promotion?.group_id ?? ''),
    name: promotion?.name ?? '',
    discount_type: promotion?.discount_type ?? 'percent',
    discount_value: !promotion
      ? ''
      : promotion.discount_type === 'fixed'
        ? centsToInput(promotion.discount_value)
        : String(promotion.discount_value),
    starts_at: promotion?.starts_at ?? '',
    ends_at: promotion?.ends_at ?? '',
    item_ids: Object.fromEntries(promotion?.item_ids.map((id) => [id, 1]) ?? []),
  }
  const form = useForm({
    defaultValues,
    canSubmitWhenInvalid: true,
    validators: {
      onSubmit: ({ value }) => {
        const fields = validatePromotion(value)
        return Object.keys(fields).length > 0 ? { fields } : undefined
      },
    },
    onSubmit: ({ value }) =>
      mutation.mutate(
        {
          ...value,
          id: promotion?.id,
          group_id: value.group_id ? Number(value.group_id) : null,
          discount_value: parseDiscount(value.discount_type, value.discount_value)!,
          item_ids: Object.keys(value.item_ids).map(Number),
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
        <form.Field name="group_id">
          {(field) => (
            <SelectField
              label="Group (optional)"
              options={[
                { value: '', label: 'No group' },
                ...groups.map((group) => ({ value: String(group.id), label: group.name })),
              ]}
              {...bindField(field, mutation)}
            />
          )}
        </form.Field>
        <div className="grid grid-cols-2 items-start gap-4">
          <form.Field name="discount_type">
            {(field) => <SelectField label="Discount type" options={discountTypes} {...bindField(field, mutation)} />}
          </form.Field>
          <form.Subscribe selector={(state) => state.values.discount_type}>
            {(type) => (
              <form.Field name="discount_value">
                {(field) => (
                  <TextField
                    label={type === 'percent' ? 'Discount (%)' : 'Discount (USD)'}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={type === 'percent' ? '15' : '2.50'}
                    {...bindField(field, mutation)}
                  />
                )}
              </form.Field>
            )}
          </form.Subscribe>
        </div>
        <form.Field name="starts_at">
          {(field) => <TextField label="Start" type="datetime-local" {...bindField(field, mutation)} />}
        </form.Field>
        <form.Field name="ends_at">
          {(field) => (
            <TextField
              label="End"
              type="datetime-local"
              description={`Restaurant time (${timeZone.replaceAll('_', ' ')}).`}
              {...bindField(field, mutation)}
            />
          )}
        </form.Field>
        <form.Field name="item_ids">
          {(field) => <ItemChecklist label="Applies to" {...bindField(field, mutation)} />}
        </form.Field>
        <Button type="submit" size="lg" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Save'}
        </Button>
      </FieldGroup>
    </form>
  )
}
