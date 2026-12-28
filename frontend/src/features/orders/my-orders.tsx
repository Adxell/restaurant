import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/use-page-title'
import { formatDateTime } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import { myOrdersQuery } from './api'
import { LoadMore } from './load-more'
import { OutOfDate } from './out-of-date'
import { StatusBadge } from './status'

export const MyOrders = () => {
  usePageTitle('Your orders')
  const query = useInfiniteQuery(myOrdersQuery)
  const orders = query.data?.pages.flatMap((page) => page.orders)
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-4xl">Your orders</h1>
      <OutOfDate query={query} />
      {query.isPending ? (
        <p role="status">Loading your orders…</p>
      ) : !orders ? (
        <QueryError message="Your orders couldn't be loaded." onRetry={() => query.refetch()} />
      ) : orders.length === 0 ? (
        <>
          <p className="text-muted-foreground">You haven't ordered anything yet.</p>
          <Button asChild>
            <Link to="/menu">See the menu</Link>
          </Button>
        </>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li
              key={order.id}
              className="relative space-y-1 rounded-xl border bg-card p-4 transition-shadow hover:shadow-md has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg">
                  <Link
                    to="/orders/$orderId"
                    params={{ orderId: String(order.id) }}
                    className="outline-none after:absolute after:inset-0"
                  >
                    Order #{order.id}
                  </Link>
                </h2>
                <StatusBadge status={order.status} />
              </div>
              <p className="text-sm break-words text-muted-foreground">
                {order.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}
              </p>
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-muted-foreground">{formatDateTime(order.created_at)}</span>
                <span className="font-semibold tabular-nums">{formatCents(order.total_cents)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <LoadMore query={query} label="Load older orders" />
    </div>
  )
}
