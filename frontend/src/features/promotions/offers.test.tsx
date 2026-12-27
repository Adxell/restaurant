import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cart } from '@/features/cart/cart'
import { routeTree } from '@/routeTree.gen'

const item = (id: number, name: string, price_cents: number) => ({
  id, name, description: '', price_cents, is_available: true, image: '', video: '',
})
const burger = item(1, 'Burger', 1250)
const soda = item(2, 'Soda', 250)
const lunch = {
  id: 1, name: 'Lunch', description: '', price_cents: 1300, is_available: true,
  items: [
    { menu_item_id: 1, name: 'Burger', image: '', quantity: 1 },
    { menu_item_id: 2, name: 'Soda', image: '', quantity: 2 },
  ],
}

let role: string
let answers: Record<string, unknown>
let changes: { request: string; body: unknown }[]

beforeEach(() => {
  role = 'admin'
  changes = []
  answers = {
    '/admin/menu-items': { items: [burger, soda] },
    '/admin/combos': { combos: [] },
    '/admin/promotions': { promotions: [], time_zone: 'America/Bogota' },
    '/admin/promotion-groups': { groups: [{ id: 3, name: 'Seasonal', description: 'All year' }] },
  }
  cart.clear()
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('scrollTo', () => {})
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = url.replace('/api/v1', '')
    if (path === '/auth/me') return Response.json({ id: 1, first_name: 'Ana', role })
    if (init.method !== 'GET' && path !== '/orders/quote') {
      changes.push({ request: `${init.method} ${path}`, body: init.body && JSON.parse(init.body as string) })
      const answer = answers[`${init.method} ${path}`]
      return answer instanceof Response ? answer : Response.json({})
    }
    return Response.json(answers[path])
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = (path: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({ routeTree, context: { queryClient }, history: createMemoryHistory({ initialEntries: [path] }) })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
const fill = async (label: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(label), { target: { value } })

test('the menu shows combos and discounted prices, and both go in the cart', async () => {
  role = 'customer'
  const promotion = { name: 'Burger week', discount_cents: 250, ends_at: '2026-12-31T23:00:00Z' }
  answers['/menu'] = { items: [{ ...burger, promotion }, soda], combos: [lunch] }
  open('/menu')
  const dishes = within(await screen.findByRole('region', { name: 'Dishes' }))
  dishes.getByText('Burger week')
  dishes.getByText('$12.50')
  dishes.getByText('$10.00')
  within(screen.getByRole('region', { name: 'Combos' })).getByText('1 × Burger, 2 × Soda')
  await click('Add Lunch to cart')
  await click('Add Burger to cart')
  expect(cart.get()).toEqual([
    { combo_id: 1, quantity: 1 },
    { menu_item_id: 1, quantity: 1 },
  ])
})

test('the cart shows the discount and what the combo contains', async () => {
  role = 'customer'
  cart.set({ combo_id: 1 }, 1)
  cart.set({ menu_item_id: 1 }, 2)
  answers['/orders/quote'] = {
    lines: [
      { combo_id: 1, name: 'Lunch', unit_price_cents: 1300, unit_discount_cents: 0, promotion_name: '', quantity: 1,
        components: [{ name: 'Burger', quantity: 1 }, { name: 'Soda', quantity: 2 }], is_available: true },
      { menu_item_id: 1, name: 'Burger', unit_price_cents: 1250, unit_discount_cents: 250, promotion_name: 'Burger week',
        quantity: 2, components: [], is_available: true },
    ],
    subtotal_cents: 3800, discount_cents: 500, total_cents: 3300,
  }
  open('/cart')
  await screen.findByText('1 × Burger, 2 × Soda')
  screen.getByText('Burger week')
  screen.getByText('$20.00')
  screen.getByText('$38.00')
  screen.getByText('−$5.00')
  screen.getByText('$33.00')
})

test('creates a combo', async () => {
  open('/admin/combos')
  await click('Add combo')
  await fill('Name', 'Lunch')
  await fill('Combo price (USD)', '13')
  fireEvent.click(await screen.findByLabelText(/Burger/))
  await click('Save')
  await screen.findByText('Choose at least two items, or two of the same.')
  expect(changes).toEqual([])

  fireEvent.click(screen.getByLabelText(/^Soda/))
  await fill('Quantity of Soda', '2')
  screen.getByText('Bought separately: $17.50')
  await click('Save')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(changes).toEqual([
    {
      request: 'POST /admin/combos',
      body: { name: 'Lunch', description: '', price_cents: 1300,
        items: [{ menu_item_id: 1, quantity: 1 }, { menu_item_id: 2, quantity: 2 }] },
    },
  ])
})

test('creates a promotion', async () => {
  open('/admin/promotions')
  await screen.findByText('No promotions yet. Add the first one.')
  await click('Add promotion')
  await screen.findByText('Restaurant time (America/Bogota).')
  await fill('Name', 'Burger week')
  await fill('Group (optional)', '3')
  await fill('Discount type', 'fixed')
  await fill('Discount (USD)', '2.50')
  await fill('Start', '2026-12-26T09:00')
  await fill('End', '2026-12-26T09:00')
  fireEvent.click(await screen.findByLabelText(/Burger/))
  await click('Save')
  await screen.findByText('End must be after the start.')
  await fill('End', '2026-12-31T18:00')
  await click('Save')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(changes).toEqual([
    {
      request: 'POST /admin/promotions',
      body: { group_id: 3, name: 'Burger week', discount_type: 'fixed', discount_value: 250,
        starts_at: '2026-12-26T09:00', ends_at: '2026-12-31T18:00', item_ids: [1] },
    },
  ])
})

test('lists promotions by group and edits one', async () => {
  const promotion = { group_id: 3, discount_type: 'percent', discount_value: 15, starts_at: '2026-12-26T09:00',
    ends_at: '2026-12-31T18:00', status: 'active', item_ids: [1, 2] }
  answers['/admin/promotions'] = {
    promotions: [{ ...promotion, id: 1, name: 'Holidays' }, { ...promotion, id: 2, name: 'Loose', group_id: null }],
    time_zone: 'UTC',
  }
  open('/admin/promotions')
  const seasonal = within(await screen.findByRole('region', { name: 'Seasonal' }))
  await seasonal.findByText('Burger, Soda')
  seasonal.getByText('15%')
  within(screen.getByRole('region', { name: 'No group' })).getByText('Loose')

  await click('Edit Holidays')
  fireEvent.click(await screen.findByLabelText(/^Soda/))
  await click('Save')
  await waitFor(() => expect(changes).toHaveLength(1))
  expect(changes[0]).toMatchObject({ request: 'PUT /admin/promotions/1', body: { discount_value: 15, item_ids: [1] } })
})

test('shows when a group name is taken', async () => {
  answers['POST /admin/promotion-groups'] = Response.json(
    { error: { code: 'name_taken', message: 'Check', fields: { name: 'Another group already has this name.' } } },
    { status: 409 },
  )
  open('/admin/promotions?tab=groups')
  await click('Add group')
  await fill('Name', 'Seasonal')
  await click('Save')
  await screen.findByText('Another group already has this name.')
})
