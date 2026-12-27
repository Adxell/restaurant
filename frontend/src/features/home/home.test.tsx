import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Combo, MenuItem } from '@/features/menu/api'
import { routeTree } from '@/routeTree.gen'

const dish = (id: number, name: string, video: string, extra: Partial<MenuItem> = {}): MenuItem => ({
  id, name, video, description: `${name} description`, price_cents: 1000, is_available: true, image: '', ...extra,
})

let menu: { items: MenuItem[]; combos: Combo[] } | undefined

beforeEach(() => {
  vi.stubGlobal('scrollTo', () => {})
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('/me')) return new Response(null, { status: 401 })
    return menu ? Response.json(menu) : new Response(null, { status: 500 })
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({ routeTree, context: { queryClient }, history: createMemoryHistory({ initialEntries: ['/'] }) })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

test('starts with the pizza and shows the dish the visitor picks', async () => {
  menu = {
    items: [
      dish(1, 'Burger', 'classic-burger.mp4'),
      dish(2, 'Pizza', 'margherita-pizza.mp4'),
      dish(3, 'Salmon', 'grilled-salmon.mp4', { is_available: false }),
      dish(4, 'Bread', ''),
    ],
    combos: [],
  }
  open()
  await screen.findByRole('list', { name: 'Ingredients of Pizza' })
  const picker = within(screen.getByRole('list', { name: 'Pick a dish' }))
  expect(picker.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Burger', 'Pizza'])
  expect(screen.queryByRole('region', { name: /offers/ })).toBeNull()

  fireEvent.click(picker.getByRole('button', { name: 'Burger' }))
  const burger = within(screen.getByRole('list', { name: 'Ingredients of Burger' }))
  burger.getByText('Beef patty')
  expect(screen.queryByRole('list', { name: 'Ingredients of Pizza' })).toBeNull()

  fireEvent.error(screen.getByLabelText(/separated/))
  await screen.findByRole('list', { name: 'Ingredients of Pizza' })
  expect(picker.queryByRole('button', { name: 'Burger' })).toBeNull()
})

test('shows combos and discounted dishes that can be ordered', async () => {
  const promotion = { name: 'Pizza week', discount_cents: 200, ends_at: '2026-12-31T23:00:00Z' }
  const combo = { id: 1, name: 'Lunch', description: '', price_cents: 1500, is_available: true, items: [] }
  menu = {
    items: [dish(1, 'Burger', ''), dish(2, 'Pizza', '', { promotion })],
    combos: [combo, { ...combo, id: 2, name: 'Dinner', is_available: false }],
  }
  open()
  const offers = within(await screen.findByRole('region', { name: /offers/ }))
  expect(offers.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Lunch', 'Pizza'])
  offers.getByText('Pizza week')
})

test('still leads to the menu when the dishes cannot be loaded', async () => {
  menu = undefined
  const router = open()
  await screen.findByText("The dishes couldn't be loaded.")
  fireEvent.click(screen.getByRole('link', { name: 'Start an order' }))
  await screen.findByRole('heading', { level: 1, name: 'Menu' })
  expect(router.state.location.pathname).toBe('/menu')
})

test('links only to the sections that are on the page', async () => {
  menu = { items: [], combos: [] }
  open()
  await screen.findByRole('heading', { level: 1 })
  await vi.waitFor(() => expect(screen.queryByRole('link', { name: 'Ingredients' })).toBeNull())
  expect(screen.queryByRole('link', { name: 'Special dishes' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'See what’s in it' })).toBeNull()
  expect(screen.getAllByRole('link', { name: 'How to order' })).toHaveLength(2)
})
