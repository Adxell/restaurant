import { beforeEach, expect, test, vi } from 'vitest'

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})

const load = async () => (await import('./cart')).cart

test('adds, changes and removes items, and remembers them', async () => {
  const cart = await load()
  cart.set({ menu_item_id: 1 }, 1)
  cart.set({ combo_id: 1 }, 500)
  cart.set({ menu_item_id: 1 }, 3)
  expect(cart.get()).toEqual([
    { menu_item_id: 1, quantity: 3 },
    { combo_id: 1, quantity: 99 },
  ])
  cart.set({ combo_id: 1 }, 0)
  vi.resetModules()
  expect((await load()).get()).toEqual([{ menu_item_id: 1, quantity: 3 }])
})

test('keeps one request key until the cart changes', async () => {
  const cart = await load()
  cart.set({ menu_item_id: 1 }, 1)
  const key = cart.requestKey()
  expect(key).toMatch(/^[\d-]{7,64}$/)
  vi.resetModules()
  const reloaded = await load()
  expect(reloaded.requestKey()).toBe(key)
  reloaded.set({ menu_item_id: 1 }, 2)
  expect(reloaded.requestKey()).not.toBe(key)
})

test.each([
  ['not JSON', '{oops'],
  ['not a list', '{"a":1}'],
  ['bad lines', '[null,5,{},{"menu_item_id":"1","quantity":1},{"menu_item_id":1,"quantity":0},{"menu_item_id":1,"quantity":1.5},{"menu_item_id":1,"quantity":100}]'],
])('ignores a damaged saved cart: %s', async (_, saved) => {
  localStorage.setItem('cart', saved)
  expect((await load()).get()).toEqual([])
})

test('follows changes from other tabs', async () => {
  const cart = await load()
  localStorage.setItem('cart', '[{"menu_item_id":7,"quantity":2}]')
  window.dispatchEvent(new StorageEvent('storage', { key: 'cart' }))
  expect(cart.get()).toEqual([{ menu_item_id: 7, quantity: 2 }])
})
