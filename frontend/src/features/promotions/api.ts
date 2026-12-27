import { queryOptions } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type DiscountType = 'percent' | 'fixed'

export type PromotionInput = {
  group_id: number | null
  name: string
  discount_type: DiscountType
  /** A whole percentage, or cents. */
  discount_value: number
  /** In the restaurant's time zone, like "2026-12-26T18:30". */
  starts_at: string
  ends_at: string
  item_ids: number[]
}
export type Promotion = PromotionInput & { id: number; status: 'scheduled' | 'active' | 'ended' }

export type GroupInput = { name: string; description: string }
export type Group = GroupInput & { id: number }

const path = '/api/v1/admin/promotions'
const groupsPath = '/api/v1/admin/promotion-groups'

export const promotionsQuery = queryOptions({
  queryKey: ['admin', 'promotions'],
  queryFn: () => api<{ promotions: Promotion[]; time_zone: string }>(path),
})
export const groupsQuery = queryOptions({
  queryKey: ['admin', 'promotion-groups'],
  queryFn: () => api<{ groups: Group[] }>(groupsPath),
})

export const savePromotion = ({ id, ...body }: PromotionInput & { id?: number }) =>
  api<Promotion>(id === undefined ? path : `${path}/${id}`, { method: id === undefined ? 'POST' : 'PUT', body })
export const removePromotion = (id: number) => api<void>(`${path}/${id}`, { method: 'DELETE' })

export const saveGroup = ({ id, ...body }: GroupInput & { id?: number }) =>
  api<Group>(id === undefined ? groupsPath : `${groupsPath}/${id}`, { method: id === undefined ? 'POST' : 'PUT', body })
export const removeGroup = (id: number) => api<void>(`${groupsPath}/${id}`, { method: 'DELETE' })
