import { expect, test } from 'vitest'
import { type PromotionFormValues, validatePromotion } from './validation'

const valid: PromotionFormValues = {
  group_id: '',
  name: 'Summer',
  discount_type: 'percent',
  discount_value: '15',
  starts_at: '2026-06-01T09:00',
  ends_at: '2026-06-01T18:00',
  item_ids: { 1: 1 },
}

test('accepts valid promotions', () => {
  expect(validatePromotion(valid)).toEqual({})
  expect(validatePromotion({ ...valid, discount_value: '100%' })).toEqual({})
  expect(validatePromotion({ ...valid, discount_type: 'fixed', discount_value: '2.50' })).toEqual({})
  expect(validatePromotion({ ...valid, ends_at: '2026-06-01T09:01' })).toEqual({})
})

test.each<[Partial<PromotionFormValues>, keyof PromotionFormValues, string]>([
  [{ name: ' \u200b' }, 'name', 'Name is required.'],
  [{ discount_value: ' ' }, 'discount_value', 'Discount is required.'],
  [{ discount_value: '12.5' }, 'discount_value', 'Enter a whole percentage like 15.'],
  [{ discount_value: '-5' }, 'discount_value', 'Enter a whole percentage like 15.'],
  [{ discount_value: '0' }, 'discount_value', 'Discount must be more than 0.'],
  [{ discount_value: '101' }, 'discount_value', 'Discount must be 100% or less.'],
  [{ discount_type: 'fixed', discount_value: '2.505' }, 'discount_value', 'Enter an amount like 2.50.'],
  [{ starts_at: '' }, 'starts_at', 'Start is required.'],
  [{ ends_at: '' }, 'ends_at', 'End is required.'],
  [{ ends_at: '2026-06-01T09:00' }, 'ends_at', 'End must be after the start.'],
  [{ ends_at: '2025-12-31T23:59' }, 'ends_at', 'End must be after the start.'],
  [{ item_ids: {} }, 'item_ids', 'Choose at least one item.'],
])('refuses %o', (change, field, message) => {
  expect(validatePromotion({ ...valid, ...change })).toEqual({ [field]: message })
})
