import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { CartLine, Product } from '@/features/cart/cart'
import { api, ApiError } from '@/lib/api'

export type OrderStatus = 'pending' | 'accepted' | 'preparing' | 'completed' | 'rejected' | 'cancelled'

export type Totals = { subtotal_cents: number; discount_cents: number; total_cents: number }

export type OrderLine = {
  name: string
  unit_price_cents: number
  unit_discount_cents: number
  promotion_name: string
  quantity: number
  components: { name: string; quantity: number }[]
}

export const lineTotal = (line: OrderLine) => (line.unit_price_cents - line.unit_discount_cents) * line.quantity

export type Order = Totals & {
  id: number
  customer_name: string
  status: OrderStatus
  rejection_reason: string
  created_at: string
  updated_at: string
  lines: OrderLine[]
}

export type Quote = Totals & {
  lines: (OrderLine & Product & { is_available: boolean })[]
}

type Page = { orders: Order[]; next_cursor: number | null }

const refreshEvery = 10_000

export const isFinal = (status: OrderStatus) => ['completed', 'rejected', 'cancelled'].includes(status)
export const canCancel = (status: OrderStatus) => status === 'pending' || status === 'accepted'

export const quoteQuery = (lines: CartLine[]) =>
  queryOptions({
    queryKey: ['quote', lines],
    queryFn: () => api<Quote>('/api/v1/orders/quote', { method: 'POST', body: { lines } }),
    enabled: lines.length > 0,
    placeholderData: keepPreviousData,
  })

type OrderInput = { lines: CartLine[]; expected_total_cents: number; request_key: string }

export const placeOrder = async (body: OrderInput) => {
  try {
    return await api<Order>('/api/v1/orders', { method: 'POST', body })
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) throw error
    throw new Error("We couldn't confirm your order. Check your connection and try again. It won't be sent twice.")
  }
}

const pages = (path: string, params: string[][] = []) => ({
  queryFn: ({ pageParam }: { pageParam: number | null }) => {
    const query = new URLSearchParams(pageParam === null ? params : [...params, ['cursor', String(pageParam)]])
    return api<Page>(query.size > 0 ? `${path}?${query}` : path)
  },
  initialPageParam: null as number | null,
  getNextPageParam: (last: Page) => last.next_cursor,
  refetchInterval: refreshEvery,
})

export const myOrdersQuery = infiniteQueryOptions({ queryKey: ['orders', 'mine'], ...pages('/api/v1/orders') })

export const myOrderQuery = (id: string) =>
  queryOptions({
    queryKey: ['orders', 'mine', id],
    queryFn: () => api<Order>(`/api/v1/orders/${encodeURIComponent(id)}`),
    refetchInterval: ({ state }) => (state.data && isFinal(state.data.status) ? false : refreshEvery),
  })

export const cancelOrder = (id: number) => api<Order>(`/api/v1/orders/${id}/cancel`, { method: 'POST' })

/** Orders the kitchen still has to work on come oldest first, so nobody is left waiting. */
export const adminOrdersQuery = (statuses: OrderStatus[], oldestFirst: boolean) =>
  infiniteQueryOptions({
    queryKey: ['orders', 'admin', statuses],
    ...pages('/api/v1/admin/orders', [
      ...statuses.map((status) => ['status', status]),
      ...(oldestFirst ? [['sort', 'oldest']] : []),
    ]),
  })

export type AdminAction = 'accept' | 'prepare' | 'complete'

export const advanceOrder = ({ id, action }: { id: number; action: AdminAction }) =>
  api<Order>(`/api/v1/admin/orders/${id}/${action}`, { method: 'POST' })

export const rejectOrder = ({ id, reason }: { id: number; reason: string }) =>
  api<Order>(`/api/v1/admin/orders/${id}/reject`, { method: 'POST', body: { reason } })
