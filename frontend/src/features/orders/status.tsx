import { Badge } from '@/components/ui/badge'
import type { OrderStatus } from './api'

export const statusNames: Record<OrderStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  preparing: 'Preparing',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

const variants = {
  pending: 'outline',
  accepted: 'default',
  preparing: 'default',
  completed: 'secondary',
  rejected: 'destructive',
  cancelled: 'secondary',
} as const

export const StatusBadge = ({ status }: { status: OrderStatus }) => (
  <Badge variant={variants[status]}>{statusNames[status]}</Badge>
)
