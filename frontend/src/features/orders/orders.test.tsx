import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cart } from '@/features/cart/cart'
import { routeTree } from '@/routeTree.gen'
import type { Order } from './api'

const order = (changes: Partial<Order> = {}): Order => ({
  id: 7,
  customer_name: 'Ana Ruiz',
  status: 'pending',
  rejection_reason: '',
  subtotal_cents: 2500,
  discount_cents: 0,
  total_cents: 2500,
  created_at: '2026-12-26T12:00:00Z',
  updated_at: '2026-12-26T12:00:00Z',
  lines: [{ name: 'Burger', unit_price_cents: 1250, unit_discount_cents: 0, promotion_name: '', components: [], quantity: 2 }],
  ...changes,
})
const item = { id: 1, name: 'Burger', description: '', price_cents: 1250, is_available: true, image: '', video: '' }

let role: string | null
let answers: Record<string, () => unknown>
let calls: { request: string; body: unknown }[]

beforeEach(() => {
  role = 'customer'
  calls = []
  answers = { 'GET /menu': () => ({ items: [item], combos: [] }) }
  cart.clear()
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('scrollTo', () => {})
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/auth/me')) {
      return role ? Response.json({ id: 1, first_name: 'Ana', role }) : new Response(null, { status: 401 })
    }
    const request = `${init.method} ${url.replace('/api/v1', '')}`
    if (init.method !== 'GET') calls.push({ request, body: init.body && JSON.parse(init.body as string) })
    const answer = answers[request]?.()
    if (answer === undefined) throw new Error(`unexpected request: ${request}`)
    return answer instanceof Response ? answer : Response.json(answer)
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const failure = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status })

const open = (path: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}
const button = (name: string) => screen.findByRole<HTMLButtonElement>('button', { name })
const click = async (name: string) => {
  await waitFor(async () => expect((await button(name)).disabled).toBe(false))
  fireEvent.click(await button(name))
}

test('orders from the menu, and confirms again when the price changed', async () => {
  let price = 1250
  answers['POST /orders/quote'] = () => {
    const { quantity } = cart.get()[0]!
    const line = { menu_item_id: 1, name: 'Burger', unit_price_cents: price, unit_discount_cents: 0, promotion_name: '', components: [], quantity, is_available: true }
    return { lines: [line], subtotal_cents: price * quantity, discount_cents: 0, total_cents: price * quantity }
  }
  answers['POST /orders'] = () => failure(409, 'total_changed', 'Prices have changed.')
  answers['GET /orders/7'] = () => order()

  const router = open('/menu')
  await click('Add Burger to cart')
  await screen.findByText('1 in cart')
  expect((await screen.findByRole('link', { name: 'View cart' })).getAttribute('href')).toBe('/cart')
  fireEvent.click(await screen.findByRole('link', { name: 'Cart, 1 item' }))
  await click('One more Burger')
  await screen.findAllByText('$25.00')

  price = 1300
  await click('Place order')
  await screen.findByText('Prices have changed.')
  await screen.findAllByText('$26.00')
  answers['POST /orders'] = () => order()
  await click('Place order')
  await screen.findByRole('heading', { name: 'Order #7' })

  expect(router.state.location.pathname).toBe('/orders/7')
  expect(document.title).toBe('Order #7 · Restaurant')
  const placed = calls.filter(({ request }) => request === 'POST /orders')
  const lines = [{ menu_item_id: 1, quantity: 2 }]
  expect(placed.map(({ body }) => body)).toMatchObject([
    { lines, expected_total_cents: 2500 },
    { lines, expected_total_cents: 2600 },
  ])
  await waitFor(() => expect(cart.get()).toEqual([]))
})

const burgerQuote = (is_available = true) => ({
  lines: [{ menu_item_id: 1, name: 'Burger', unit_price_cents: 1250, unit_discount_cents: 0, promotion_name: '', components: [], quantity: 1, is_available }],
  subtotal_cents: 1250, discount_cents: 0, total_cents: 1250,
})

test('offers to log in again when the login expired', async () => {
  cart.set({ menu_item_id: 1 }, 1)
  answers['POST /orders/quote'] = () => burgerQuote()
  answers['POST /orders'] = () => failure(401, 'unauthenticated', 'Please log in.')
  const router = open('/cart')
  await click('Place order')
  role = null
  fireEvent.click(await screen.findByRole('link', { name: 'Log in again' }))
  await screen.findByLabelText('Password')
  expect(router.state.location.search).toEqual({ redirect: '/cart' })
})

test('ordering again after a lost answer repeats the same request', async () => {
  cart.set({ menu_item_id: 1 }, 1)
  answers['POST /orders/quote'] = () => burgerQuote()
  answers['POST /orders'] = () => {
    throw new TypeError('Failed to fetch')
  }
  answers['GET /orders/7'] = () => order()
  open('/cart')
  await click('Place order')
  await screen.findByText(/It won't be sent twice/)
  answers['POST /orders'] = () => order()
  await click('Place order')
  await screen.findByRole('heading', { name: 'Order #7' })

  const [first, second] = calls.filter(({ request }) => request === 'POST /orders')
  expect((first!.body as { request_key: string }).request_key).toBeTruthy()
  expect(second).toEqual(first)
})

test("an unavailable item blocks the order until it's removed", async () => {
  cart.set({ menu_item_id: 1 }, 1)
  answers['POST /orders/quote'] = () => ({
    lines: [{ menu_item_id: 1, name: 'Burger', unit_price_cents: 1250, unit_discount_cents: 0, promotion_name: '', components: [], quantity: 1, is_available: false }],
    subtotal_cents: 0, discount_cents: 0, total_cents: 0,
  })
  open('/cart')
  await screen.findByText(/No longer available/)
  expect((await button('Place order')).disabled).toBe(true)
  await click('Remove Burger')
  await screen.findByText('Your cart is empty.')
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Your cart' }))
})

test('visitors log in to see their cart, and admins cannot order', async () => {
  role = null
  cart.set({ menu_item_id: 1 }, 1)
  const router = open('/cart')
  await button('Log in')
  await screen.findByText(/Your cart is saved/)
  expect(router.state.location.search).toEqual({ redirect: '/cart' })
  cleanup()

  role = 'admin'
  open('/menu')
  await screen.findByRole('link', { name: 'Admin' })
  await screen.findByText('Burger')
  expect(screen.queryByRole('button', { name: 'Add Burger to cart' })).toBeNull()
  cleanup()
  open('/cart')
  await screen.findByText(/Only customers can place orders/)
})

test('cancels an order, and explains when it is too late', async () => {
  let current = order({ status: 'accepted' })
  answers['GET /orders/7'] = () => current
  answers['POST /orders/7/cancel'] = () => {
    current = order({ status: 'preparing' })
    return failure(409, 'wrong_status', 'This order is already preparing.')
  }
  open('/orders/7')
  await click('Cancel order')
  await click('Cancel order')
  await screen.findByText('This order is already preparing.')
  await click('Close')
  await screen.findByText(/can't be cancelled anymore/)
  expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull()
})

test('warns when the kitchen list stops updating', async () => {
  role = 'admin'
  const path = 'GET /admin/orders?status=pending&status=accepted&status=preparing&sort=oldest'
  answers[path] = () => ({ orders: [order()], next_cursor: null })
  answers['POST /admin/orders/7/accept'] = () => order({ status: 'accepted' })
  open('/admin/orders')
  await button('Accept order 7')
  answers[path] = () => failure(500, 'internal', 'Something went wrong.')
  await click('Accept order 7')
  await screen.findByText('This page stopped updating')
  await screen.findByText('#7')
})

test('shows why an order was rejected', async () => {
  answers['GET /orders/7'] = () => order({ status: 'rejected', rejection_reason: 'Out of beef' })
  open('/orders/7')
  await screen.findByText('Out of beef')
  expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull()
})

test("says when an order isn't found", async () => {
  answers['GET /orders/99'] = () => failure(404, 'not_found', 'Order not found.')
  open('/orders/99')
  await screen.findByText('Order not found.')
})

test('loads older orders', async () => {
  answers['GET /orders'] = () => ({ orders: [order()], next_cursor: 7 })
  answers['GET /orders?cursor=7'] = () => ({ orders: [order({ id: 3 })], next_cursor: null })
  open('/orders')
  await screen.findByText('Order #7')
  await click('Load older orders')
  await screen.findByText('Order #3')
  expect(screen.queryByRole('button', { name: 'Load older orders' })).toBeNull()
})

test('admins move an order forward and need a reason to reject it', async () => {
  role = 'admin'
  let orders = [order(), order({ id: 8 })]
  answers['GET /admin/orders?status=pending&status=accepted&status=preparing&sort=oldest'] = () => ({ orders, next_cursor: null })
  answers['POST /admin/orders/7/accept'] = () => (orders = [order({ status: 'accepted' }), order({ id: 8 })])[0]
  answers['POST /admin/orders/8/reject'] = () => {
    orders = [orders[0]!]
    return order({ id: 8, status: 'rejected', rejection_reason: 'Closed' })
  }
  open('/admin')
  await click('Accept order 7')
  await button('Start preparing order 7')

  await click('Reject order 8')
  fireEvent.change(await screen.findByLabelText('Reason'), { target: { value: '   ' } })
  await click('Reject order')
  await screen.findByText('Reason is required.')
  expect(calls).toHaveLength(1)
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Closed' } })
  await click('Reject order')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(calls[1]).toEqual({ request: 'POST /admin/orders/8/reject', body: { reason: 'Closed' } })
  expect(screen.queryByText('#8')).toBeNull()
})
