import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { routeTree } from '@/routeTree.gen'
import { AdminMenu } from './admin-menu'
import type { Combo, MenuItem } from './api'

let items: MenuItem[]
let combos: Combo[]
let calls: { method: string; url: string; body: unknown }[]
let nextChange: Response | undefined

beforeEach(() => {
  items = [
    { id: 1, name: 'Sandwich', description: 'Ham', price_cents: 1050, is_available: true, image: 'ham sandwich.jpg', video: 'ham.mp4' },
    { id: 2, name: 'Soda', description: '', price_cents: 250, is_available: false, image: '', video: '' },
  ]
  combos = []
  calls = []
  nextChange = undefined
  // Radix's switch needs this and jsdom doesn't have it.
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('scrollTo', () => {})
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/me')) return new Response(null, { status: 401 })
    if (init.method === 'GET') return Response.json({ items, combos })
    calls.push({ method: init.method!, url, body: init.body ? JSON.parse(init.body as string) : undefined })
    return nextChange ?? new Response(null, { status: 204 })
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const show = (ui: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>,
  )
const open = (path: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  const { container } = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { container, router }
}
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

test('customers see prices and which items are unavailable', async () => {
  open('/menu')
  await screen.findByText('$10.50')
  expect(screen.getAllByText('Unavailable')).toHaveLength(1)
  expect(screen.getByText('Unavailable').closest('li')!.textContent).toContain('Soda')
})

test('shows a placeholder when a dish has no photo or it fails to load', async () => {
  const { container } = open('/menu')
  await screen.findByText('Sandwich')
  const main = container.querySelector('main')!
  const photos = main.querySelectorAll('img')
  expect([...photos].map((img) => img.getAttribute('src'))).toEqual(['/api/v1/images/ham%20sandwich.jpg'])
  fireEvent.error(photos[0]!)
  expect(main.querySelector('img')).toBeNull()
})

test('opens the page of a dish, and names the ingredients when its video ends', async () => {
  items[0]!.video = 'classic-burger.mp4'
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  const { router } = open('/menu')
  fireEvent.click(await screen.findByRole('link', { name: 'Sandwich' }))
  await screen.findByRole('heading', { level: 1, name: 'Sandwich' })
  expect(router.state.location.pathname).toBe('/menu/1')
  screen.getByText('$10.50')
  screen.getByText('Ham')
  screen.getByText('Beef patty')
  const video = screen.getByLabelText('Sandwich, separated into its ingredients')
  expect(video.getAttribute('src')).toBe('/api/v1/videos/classic-burger.mp4')

  fireEvent.loadedMetadata(video)
  expect(play).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('button', { name: 'Replay video' })).toBeNull()
  fireEvent.ended(video)
  await click('Replay video')
  expect(play).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('button', { name: 'Replay video' })).toBeNull()

  fireEvent.click(screen.getByRole('link', { name: 'Back to menu' }))
  await screen.findByRole('link', { name: 'Soda' })
})

test('shows the last frame when autoplay is blocked', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new Error('blocked'))
  open('/menu/1')
  fireEvent.loadedMetadata(await screen.findByLabelText(/separated/))
  await screen.findByRole('button', { name: 'Replay video' })
})

test('does not play the video when motion is reduced', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  open('/menu/1')
  fireEvent.loadedMetadata(await screen.findByLabelText(/separated/))
  expect(play).not.toHaveBeenCalled()
})

test('a dish page shows the photo when the video fails to load', async () => {
  const { container } = open('/menu/1')
  fireEvent.error(await screen.findByLabelText(/separated/))
  expect(container.querySelector('video')).toBeNull()
  expect(container.querySelector('img')).not.toBeNull()
})

test('a dish page works without a video, and says when there is no such dish', async () => {
  open('/menu/2')
  await screen.findByRole('heading', { level: 1, name: 'Soda' })
  screen.getByText('Unavailable')
  cleanup()
  open('/menu/99')
  await screen.findByText("This dish isn't on the menu.")
})

test('offers a retry when the menu fails to load', async () => {
  const working = fetch
  vi.stubGlobal('fetch', async () => new Response('', { status: 502 }))
  open('/menu')
  await screen.findByText("The menu couldn't be loaded.")
  vi.stubGlobal('fetch', working)
  await click('Try again')
  await screen.findByText('Sandwich')
})

test('checks a new item, then saves the price in cents', async () => {
  show(<AdminMenu />)
  await click('Add item')
  type('Name', '   ')
  type('Price (USD)', '4.999')
  await click('Save')
  await screen.findByText('Name is required.')
  await screen.findByText('Enter a price like 12.50.')
  expect(calls).toEqual([])

  type('Name', 'Pie')
  type('Price (USD)', '4.35')
  await click('Save')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(calls).toEqual([
    { method: 'POST', url: '/api/v1/admin/menu-items', body: { name: 'Pie', description: '', price_cents: 435 } },
  ])
})

test('edits an item and shows errors from the API on the field', async () => {
  show(<AdminMenu />)
  await click('Edit Sandwich')
  expect((screen.getByLabelText('Price (USD)') as HTMLInputElement).value).toBe('10.50')
  type('Price (USD)', '11')
  nextChange = Response.json(
    { error: { code: 'validation', message: 'Check', fields: { price_cents: 'Refused.' } } },
    { status: 422 },
  )
  await click('Save')
  await screen.findByText('Refused.')
  expect(calls).toEqual([
    {
      method: 'PUT',
      url: '/api/v1/admin/menu-items/1',
      body: { name: 'Sandwich', description: 'Ham', price_cents: 1100 },
    },
  ])
})

test('changes availability', async () => {
  show(<AdminMenu />)
  const toggle = await screen.findByRole('switch', { name: 'Soda is available' })
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  items[1]!.is_available = true
  fireEvent.click(toggle)
  await waitFor(() =>
    expect(calls).toEqual([
      { method: 'PATCH', url: '/api/v1/admin/menu-items/2/availability', body: { is_available: true } },
    ]),
  )
  await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
  expect(toggle.getAttribute('aria-checked')).toBe('true')
})

test('asks before removing, and says why it was refused', async () => {
  show(<AdminMenu />)
  ;(await screen.findByRole('button', { name: 'Remove Sandwich' })).focus()
  await click('Remove Sandwich')
  await click('Cancel')
  expect(calls).toEqual([])
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Sandwich' })))
  await click('Remove Sandwich')
  nextChange = Response.json({ error: { code: 'in_combo', message: 'Part of a combo.' } }, { status: 409 })
  await click('Remove')
  await screen.findByText('Part of a combo.')
  nextChange = undefined
  await click('Remove')
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(calls).toHaveLength(2)
})
