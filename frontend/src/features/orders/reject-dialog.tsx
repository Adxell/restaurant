import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormError } from '@/components/form-error'
import { TextareaField } from '@/components/textarea-field'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FieldGroup } from '@/components/ui/field'
import { useReturnFocus } from '@/hooks/use-return-focus'
import { bindField } from '@/lib/form'
import { isBlank } from '@/lib/validation'
import { type Order, rejectOrder } from './api'

const validateReason = (reason: string) => {
  if (isBlank(reason)) return 'Reason is required.'
  if ([...reason.trim()].length > 500) return 'Reason must be 500 characters or fewer.'
}

export const RejectDialog = ({ order, onClose }: { order: Order; onClose: () => void }) => {
  const returnFocus = useReturnFocus()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: rejectOrder,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  })
  const form = useForm({
    defaultValues: { reason: '' },
    canSubmitWhenInvalid: true,
    validators: {
      onSubmit: ({ value }) => {
        const reason = validateReason(value.reason)
        return reason ? { fields: { reason } } : undefined
      },
    },
    onSubmit: ({ value }) => mutation.mutate({ id: order.id, reason: value.reason }, { onSuccess: onClose }),
  })

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        className="max-h-[calc(100svh-2rem)] overflow-y-auto"
        onCloseAutoFocus={returnFocus}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Reject order #{order.id}</DialogTitle>
          <DialogDescription>{order.customer_name} will see the reason.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!mutation.isPending) form.handleSubmit()
          }}
        >
          <FieldGroup>
            <FormError error={mutation.error} />
            <form.Field name="reason">
              {(field) => <TextareaField label="Reason" {...bindField(field, mutation)} />}
            </form.Field>
            <Button type="submit" size="lg" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending ? 'Rejecting…' : 'Reject order'}
            </Button>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  )
}
