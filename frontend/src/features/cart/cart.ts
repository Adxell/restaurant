import { useSyncExternalStore } from 'react'

export type Product = { menu_item_id: number; combo_id?: undefined } | { combo_id: number; menu_item_id?: undefined }

export type CartLine = Product & { quantity: number }

export const productKey = (product: Product) =>
  product.combo_id === undefined ? `item-${product.menu_item_id}` : `combo-${product.combo_id}`

export const maxQuantity = 99
const key = 'cart'
const requestKeyName = 'cart-request-key'
const listeners = new Set<() => void>()

const isWhole = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0

const read = (): CartLine[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(saved)) return []
    const valid = new Map<string, CartLine>()
    for (const line of saved) {
      const { menu_item_id, combo_id, quantity } = (line ?? {}) as Record<string, unknown>
      if (!isWhole(quantity) || quantity > maxQuantity) continue
      if (isWhole(menu_item_id)) valid.set(productKey({ menu_item_id }), { menu_item_id, quantity })
      else if (isWhole(combo_id)) valid.set(productKey({ combo_id }), { combo_id, quantity })
    }
    return [...valid.values()]
  } catch {
    return []
  }
}

let lines = read()
let requestKey = ''

const update = (next: CartLine[]) => {
  lines = next
  requestKey = ''
  try {
    localStorage.removeItem(requestKeyName)
    localStorage.setItem(key, JSON.stringify(next))
  } catch {
    // Storage is blocked or full: the cart still works until the page closes.
  }
  listeners.forEach((listener) => listener())
}

// Keeps other tabs up to date. The key is null when all storage is cleared.
window.addEventListener('storage', (event) => {
  if (event.key !== key && event.key !== null) return
  lines = read()
  listeners.forEach((listener) => listener())
})

export const cart = {
  get: () => lines,
  set: (product: Product, quantity: number) => {
    const key = productKey(product)
    const line = { ...product, quantity: Math.min(quantity, maxQuantity) }
    if (quantity <= 0) update(lines.filter((l) => productKey(l) !== key))
    else if (lines.some((l) => productKey(l) === key)) update(lines.map((l) => (productKey(l) === key ? line : l)))
    else update([...lines, line])
  },
  clear: () => update([]),
  /**
   * Stays the same until the cart changes, even after a reload, so the API can
   * tell a repeated attempt from a new order.
   */
  requestKey: () => {
    // Not randomUUID, which only exists on HTTPS and localhost.
    requestKey ||= crypto.getRandomValues(new Uint32Array(4)).join('-')
    try {
      requestKey = localStorage.getItem(requestKeyName) ?? requestKey
      localStorage.setItem(requestKeyName, requestKey)
    } catch {
      // Storage is blocked: the key lasts until the page closes.
    }
    return requestKey
  },
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useCart = () => useSyncExternalStore(subscribe, cart.get)
