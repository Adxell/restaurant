import { createFileRoute } from '@tanstack/react-router'
import { MyOrders } from '@/features/orders/my-orders'

export const Route = createFileRoute('/_customer/orders/')({ component: MyOrders })
