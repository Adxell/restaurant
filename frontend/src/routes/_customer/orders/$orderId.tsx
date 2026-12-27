import { createFileRoute } from '@tanstack/react-router'
import { OrderDetails } from '@/features/orders/order-details'

const OrderPage = () => {
  const { orderId } = Route.useParams()
  return <OrderDetails key={orderId} orderId={orderId} />
}

export const Route = createFileRoute('/_customer/orders/$orderId')({ component: OrderPage })
