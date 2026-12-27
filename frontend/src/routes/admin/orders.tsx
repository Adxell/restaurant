import { createFileRoute } from '@tanstack/react-router'
import { AdminOrders, type OrderFilter, orderFilters } from '@/features/orders/admin-orders'

const OrdersPage = () => {
  const { show = 'open' } = Route.useSearch()
  return <AdminOrders filter={show} />
}

export const Route = createFileRoute('/admin/orders')({
  validateSearch: (search): { show?: OrderFilter } => ({ show: orderFilters.find((value) => value === search.show) }),
  component: OrdersPage,
})
