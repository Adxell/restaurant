import { useMutation } from '@tanstack/react-query'
import { FormError } from '@/components/form-error'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useReturnFocus } from '@/hooks/use-return-focus'

type Props = {
  name: string
  description: string
  remove: () => Promise<void>
  refresh: () => Promise<unknown>
  onClose: () => void
}

export const RemoveDialog = ({ name, description, remove, refresh, onClose }: Props) => {
  const returnFocus = useReturnFocus()
  const mutation = useMutation({ mutationFn: remove, onSettled: refresh })
  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent onCloseAutoFocus={returnFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {name}?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={mutation.error} />
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          {/* Not AlertDialogAction, which would close the dialog before the API answers. */}
          <Button
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(undefined, { onSuccess: onClose })}
          >
            {mutation.isPending ? 'Removing…' : 'Remove'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
