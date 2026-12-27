import { type QueryClient, queryOptions } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type MenuItem = {
  id: number
  name: string
  description: string
  price_cents: number
  is_available: boolean
  image: string
  video: string
  promotion?: { name: string; discount_cents: number; ends_at: string }
}

export type ComboItem = { menu_item_id: number; name: string; image: string; quantity: number }

export type Combo = {
  id: number
  name: string
  description: string
  price_cents: number
  is_available: boolean
  items: ComboItem[]
}

export const comboContents = (items: ComboItem[]) => items.map((item) => `${item.quantity} × ${item.name}`).join(', ')

export type MenuItemInput = Pick<MenuItem, 'name' | 'description' | 'price_cents'>

export const menuQuery = queryOptions({
  queryKey: ['menu'],
  queryFn: () => api<{ items: MenuItem[]; combos: Combo[] }>('/api/v1/menu'),
})

const adminPath = '/api/v1/admin/menu-items'

export const adminItemsQuery = queryOptions({
  queryKey: ['admin', 'menu-items'],
  queryFn: () => api<{ items: MenuItem[] }>(adminPath),
})

export const saveItem = ({ id, ...body }: MenuItemInput & { id?: number }) =>
  id === undefined
    ? api<MenuItem>(adminPath, { method: 'POST', body })
    : api<MenuItem>(`${adminPath}/${id}`, { method: 'PUT', body })

export const setItemAvailable = ({ id, is_available }: Pick<MenuItem, 'id' | 'is_available'>) =>
  api<MenuItem>(`${adminPath}/${id}/availability`, { method: 'PATCH', body: { is_available } })

export const removeItem = (id: number) => api<void>(`${adminPath}/${id}`, { method: 'DELETE' })

const combosPath = '/api/v1/admin/combos'

export const adminCombosQuery = queryOptions({
  queryKey: ['admin', 'combos'],
  queryFn: () => api<{ combos: Combo[] }>(combosPath),
})

type ComboInput = MenuItemInput & { items: Pick<ComboItem, 'menu_item_id' | 'quantity'>[] }

export const saveCombo = ({ id, ...body }: ComboInput & { id?: number }) =>
  id === undefined
    ? api<Combo>(combosPath, { method: 'POST', body })
    : api<Combo>(`${combosPath}/${id}`, { method: 'PUT', body })

export const removeCombo = (id: number) => api<void>(`${combosPath}/${id}`, { method: 'DELETE' })

export const refreshMenu = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: menuQuery.queryKey }),
    queryClient.invalidateQueries({ queryKey: ['admin'] }),
  ])
