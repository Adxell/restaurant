import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { createColumnHelper } from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { DataTable, type features } from '@/components/data-table'
import { FormError } from '@/components/form-error'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/use-page-title'
import { formatDateTime } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import { cn } from '@/lib/utils'
import { type AdminAction, adminOrdersQuery, advanceOrder, isFinal, type Order, type OrderStatus } from './api'
import { LineDetails } from './line-details'
import { LoadMore } from './load-more'
import { OutOfDate } from './out-of-date'
import { RejectDialog } from './reject-dialog'
import { StatusBadge, statusNames } from './status'

const openStatuses: OrderStatus[] = ['pending', 'accepted', 'preparing']
export const orderFilters = ['open', ...(Object.keys(statusNames) as OrderStatus[]), 'all'] as const
export type OrderFilter = (typeof orderFilters)[number]

const statusesOf = (filter: OrderFilter): OrderStatus[] =>
  filter === 'open' ? openStatuses : filter === 'all' ? [] : [filter]

const nextStep: Partial<Record<OrderStatus, { action: AdminAction; label: string }>> = {
  pending: { action: 'accept', label: 'Accept' },
  accepted: { action: 'prepare', label: 'Start preparing' },
  preparing: { action: 'complete', label: 'Complete' },
}

/** On phones each order is a block, so its buttons are always in view. */
const blocksOnPhones = cn(
  'max-md:[&_:is(table,tbody)]:block max-md:[&_thead]:sr-only',
  'max-md:[&_tbody_tr]:grid max-md:[&_tbody_tr]:grid-cols-2 max-md:[&_tbody_tr]:gap-y-1 max-md:[&_tbody_tr]:p-2',
  'max-md:[&_td:is(:nth-child(2),:nth-child(5))]:text-right max-md:[&_td:is(:nth-child(3),:nth-child(6))]:col-span-2',
  'max-md:[&_td:empty]:hidden',
)

const column = createColumnHelper<typeof features, Order>()

export const AdminOrders = ({ filter }: { filter: OrderFilter }) => {
  usePageTitle('Orders')
  const oldestFirst = filter !== 'all' && !statusesOf(filter).some(isFinal)
  const query = useInfiniteQuery(adminOrdersQuery(statusesOf(filter), oldestFirst))
  const orders = useMemo(() => query.data?.pages.flatMap((page) => page.orders), [query.data])
  const [rejecting, setRejecting] = useState<Order | null>(null)
  const queryClient = useQueryClient()
  const { mutate, isPending, error } = useMutation({
    mutationFn: advanceOrder,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  })

  const columns = useMemo(
    () =>
      column.columns([
        column.accessor('id', {
          header: 'Order',
          cell: ({ row: { original: order } }) => (
            <>
              <p className="font-heading text-base font-bold">#{order.id}</p>
              <p className="text-muted-foreground">{formatDateTime(order.created_at)}</p>
            </>
          ),
        }),
        column.accessor('customer_name', {
          header: 'Customer',
          cell: ({ row }) => <p className="min-w-24 break-words whitespace-normal">{row.original.customer_name}</p>,
        }),
        column.accessor('lines', {
          header: 'Items',
          cell: ({ row: { original: order } }) => (
            <ul className="min-w-40 break-words whitespace-normal">
              {order.lines.map((line, i) => (
                <li key={i}>
                  {line.quantity} × {line.name}
                  <LineDetails line={line} />
                </li>
              ))}
            </ul>
          ),
        }),
        column.accessor('total_cents', {
          header: 'Total',
          cell: ({ row }) => <span className="tabular-nums">{formatCents(row.original.total_cents)}</span>,
        }),
        column.accessor('status', {
          header: 'Status',
          cell: ({ row: { original: order } }) => (
            <>
              <StatusBadge status={order.status} />
              {order.rejection_reason && (
                <p className="min-w-32 break-words whitespace-pre-line text-muted-foreground">{order.rejection_reason}</p>
              )}
            </>
          ),
        }),
        column.display({
          id: 'actions',
          header: () => <span className="sr-only">Actions</span>,
          cell: ({ row: { original: order } }) => {
            const next = nextStep[order.status]
            return (
              next && (
                <div className="flex justify-end gap-2">
                  {order.status === 'pending' && (
                    <Button
                      variant="outline"
                      disabled={isPending}
                      aria-label={`Reject order ${order.id}`}
                      onClick={() => setRejecting(order)}
                    >
                      Reject
                    </Button>
                  )}
                  <Button
                    disabled={isPending}
                    aria-label={`${next.label} order ${order.id}`}
                    onClick={() => mutate({ id: order.id, action: next.action })}
                  >
                    {next.label}
                  </Button>
                </div>
              )
            )
          },
        }),
      ]),
    [isPending, mutate],
  )

  return (
    <div className="space-y-4">
      <h1 className="text-4xl">Orders</h1>
      <nav aria-label="Filter orders" className="flex flex-wrap gap-1">
        {orderFilters.map((value) => (
          <Button key={value} variant={value === filter ? 'secondary' : 'ghost'} size="sm" asChild>
            <Link to="/admin/orders" search={{ show: value }} aria-current={value === filter ? 'page' : undefined}>
              {value === 'open' ? 'Open' : value === 'all' ? 'All' : statusNames[value]}
            </Link>
          </Button>
        ))}
      </nav>
      <FormError error={error} />
      <OutOfDate query={query} />
      {query.isPending ? (
        <p role="status">Loading…</p>
      ) : !orders ? (
        <QueryError message="The orders couldn't be loaded." onRetry={() => query.refetch()} />
      ) : orders.length === 0 ? (
        <p className="text-muted-foreground">No orders here.</p>
      ) : (
        <DataTable
          columns={columns}
          data={orders}
          getRowId={(order) => String(order.id)}
          className={blocksOnPhones}
        />
      )}
      <LoadMore query={query} label={oldestFirst ? 'Load newer orders' : 'Load older orders'} />
      {rejecting && <RejectDialog order={rejecting} onClose={() => setRejecting(null)} />}
    </div>
  )
}
