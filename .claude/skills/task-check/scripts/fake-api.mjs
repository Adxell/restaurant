// Answers for every API call, so a check never reads or changes real data.
// The names, prices and gaps are awkward on purpose.
const now = Date.now()
const at = (hours) => new Date(now + hours * 3_600_000).toISOString()

const longName = 'Slow roasted Mediterranean vegetable lasagna'

const items = [
  { id: 1, name: longName, description: '', price_cents: 123450, is_available: true, image: '', video: '' },
  {
    id: 2, name: 'Classic burger', description: 'Beef patty, cheddar, lettuce, tomato, pickles and house sauce.',
    price_cents: 1250, is_available: true, image: 'classic-burger.jpg', video: 'classic-burger.mp4',
    promotion: { name: 'Burger week', discount_cents: 250, ends_at: at(48) },
  },
  { id: 3, name: 'Tomato soup', description: 'Hot.', price_cents: 700, is_available: false, image: 'missing.jpg', video: '' },
  { id: 4, name: 'Caesar salad', description: 'Romaine and croutons.', price_cents: 1050, is_available: true, image: 'caesar-salad.jpg', video: 'caesar-salad.mp4' },
]

const combos = [
  {
    id: 1, name: 'Lunch combo', description: '', price_cents: 1800, is_available: true,
    items: [{ menu_item_id: 2, name: 'Classic burger', image: 'classic-burger.jpg', quantity: 1 }, { menu_item_id: 1, name: longName, image: '', quantity: 2 }],
  },
]

const lines = [
  { name: 'Classic burger', unit_price_cents: 1250, unit_discount_cents: 250, promotion_name: 'Burger week', quantity: 2, components: [] },
  { name: 'Lunch combo', unit_price_cents: 1800, unit_discount_cents: 0, promotion_name: '', quantity: 1, components: [{ name: 'Classic burger', quantity: 1 }, { name: longName, quantity: 2 }] },
]

const orders = ['pending', 'accepted', 'preparing', 'completed', 'rejected', 'cancelled'].map((status, i) => ({
  id: 1006 - i, customer_name: i === 1 ? 'Maximiliana Featherstonehaugh-Montgomery' : 'Ana Ruiz', status,
  rejection_reason: status === 'rejected' ? 'The oven is broken today.' : '', created_at: at(-i - 1), updated_at: at(-i),
  lines, subtotal_cents: 4300, discount_cents: 500, total_cents: 3800,
}))

const quote = {
  lines: [
    { ...lines[0], menu_item_id: 2, is_available: true },
    { ...lines[1], name: 'Tomato soup', unit_price_cents: 700, components: [], menu_item_id: 3, is_available: false },
  ],
  subtotal_cents: 2500, discount_cents: 500, total_cents: 2000,
}

export const cart = [{ menu_item_id: 2, quantity: 2 }, { menu_item_id: 3, quantity: 1 }]

const promotions = [
  { id: 1, group_id: 1, name: 'Burger week', discount_type: 'fixed', discount_value: 250, starts_at: '2026-01-01T09:00', ends_at: '2026-12-31T22:00', item_ids: [2], status: 'active' },
  { id: 2, group_id: null, name: 'Mediterranean vegetable month', discount_type: 'percent', discount_value: 15, starts_at: '2027-01-01T09:00', ends_at: '2027-02-01T22:00', item_ids: [1, 4], status: 'scheduled' },
]

const people = {
  customer: { id: 1, email: 'ana@example.com', first_name: 'Ana', last_name: 'Ruiz', role: 'customer' },
  admin: { id: 2, email: 'admin@example.com', first_name: 'Ada', last_name: 'Mora', role: 'admin' },
}

const reads = (empty) => ({
  '/menu': { items: empty ? [] : items, combos: empty ? [] : combos },
  '/orders': { orders: empty ? [] : orders, next_before: empty ? null : 1000 },
  '/admin/orders': { orders: empty ? [] : orders, next_before: null },
  '/admin/menu-items': { items: empty ? [] : items },
  '/admin/combos': { combos: empty ? [] : combos },
  '/admin/promotions': { promotions: empty ? [] : promotions, time_zone: 'America/Bogota' },
  '/admin/promotion-groups': { groups: empty ? [] : [{ id: 1, name: 'Weekly offers', description: '' }] },
})

const problem = (status, code, message) => ({ status, body: { error: { code, message } } })

export const answer = (method, path, { role, state }) => {
  if (path === '/auth/me') return people[role] ? { status: 200, body: people[role] } : problem(401, 'unauthenticated', 'Log in first.')
  if (state === 'error') return problem(500, 'internal', 'Something went wrong. Please try again.')
  if (method === 'POST' && path === '/orders/quote') return { status: 200, body: quote }
  if (method !== 'GET') return problem(503, 'blocked', 'Blocked by the check.')
  const id = /^\/orders\/(\d+)$/.exec(path)?.[1]
  if (id) {
    const order = orders.find((o) => String(o.id) === id)
    return order ? { status: 200, body: order } : problem(404, 'not_found', 'Not found.')
  }
  const body = reads(state === 'empty')[path]
  return body ? { status: 200, body } : problem(404, 'not_found', 'Not found.')
}
