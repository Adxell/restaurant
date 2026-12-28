import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeftIcon } from 'lucide-react'
import { useState } from 'react'
import { FormError } from '@/components/form-error'
import { QueryError } from '@/components/query-error'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Price } from '@/features/menu/price'
import { usePageTitle } from '@/hooks/use-page-title'
import { useReturnFocus } from '@/hooks/use-return-focus'
import { ApiError } from '@/lib/api'
import { formatDateTime } from '@/lib/dates'
import { canCancel, cancelOrder, myOrderQuery, type Order, type OrderStatus } from './api'
import { LineDetails } from './line-details'
import { OrderTotals } from './order-totals'
import { OutOfDate } from './out-of-date'
import { StatusBadge } from './status'

const explanations: Record<OrderStatus, string> = {
  pending: 'Waiting for the restaurant to accept your order.',
  accepted: 'The restaurant accepted your order and will start preparing it soon.',
  preparing: "Your order is being prepared, so it can't be cancelled anymore.",
  completed: 'Your order is complete. Enjoy!',
  rejected: "The restaurant couldn't take your order.",
  cancelled: 'You cancelled this order.',
}

export const OrderDetails = ({ orderId }: { orderId: string }) => {
  const query = useQuery({
    ...myOrderQuery(orderId),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 3,
  })
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/orders" className="-mt-2 inline-flex items-center gap-1.5 py-2 text-sm underline-offset-4 hover:underline">
        <ArrowLeftIcon className="size-4" /> Your orders
      </Link>
      <OutOfDate query={query} />
      {query.data ? (
        <Details order={query.data} />
      ) : query.isPending ? (
        <p role="status">Loading your order…</p>
      ) : query.error instanceof ApiError && query.error.status === 404 ? (
        <p>Order not found.</p>
      ) : (
        <QueryError message="Your order couldn't be loaded." onRetry={() => query.refetch()} />
      )}
    </div>
  )
}

const Details = ({ order }: { order: Order }) => {
  usePageTitle(`Order #${order.id}`)
  const [cancelling, setCancelling] = useState(false)
  return (
    <article className="space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl">Order #{order.id}</h1>
          <span role="status">
            <StatusBadge status={order.status} />
          </span>
        </div>
        <p className="text-sm text-muted-foreground">{formatDateTime(order.created_at)}</p>
        <p>{explanations[order.status]}</p>
      </div>
      {order.rejection_reason && (
        <Alert variant="destructive">
          <AlertTitle>Reason</AlertTitle>
          <AlertDescription className="break-words whitespace-pre-line">{order.rejection_reason}</AlertDescription>
        </Alert>
      )}
      <ul className="divide-y rounded-xl border bg-card">
        {order.lines.map((line, i) => (
          <li key={i} className="flex justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="break-words">
                {line.quantity} × {line.name}
              </p>
              <LineDetails line={line} />
            </div>
            <Price cents={line.unit_price_cents * line.quantity} discountCents={line.unit_discount_cents * line.quantity} />
          </li>
        ))}
      </ul>
      <OrderTotals totals={order} />
      {canCancel(order.status) && (
        <Button variant="outline" onClick={() => setCancelling(true)}>
          Cancel order
        </Button>
      )}
      {cancelling && <CancelDialog order={order} onClose={() => setCancelling(false)} />}
    </article>
  )
}

const CancelDialog = ({ order, onClose }: { order: Order; onClose: () => void }) => {
  const returnFocus = useReturnFocus()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: cancelOrder,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  })
  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent onCloseAutoFocus={returnFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel order #{order.id}?</AlertDialogTitle>
          <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={mutation.error} />
        <AlertDialogFooter>
          <AlertDialogCancel>{canCancel(order.status) ? 'Keep order' : 'Close'}</AlertDialogCancel>
          {canCancel(order.status) && (
            <Button
              variant="destructive"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(order.id, { onSuccess: onClose })}
            >
              {mutation.isPending ? 'Cancelling…' : 'Cancel order'}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
