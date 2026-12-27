import type { ChosenItems } from '@/features/menu/item-checklist'
import { parseCents } from '@/lib/money'
import { type FieldErrors, isBlank, nameError } from '@/lib/validation'
import type { DiscountType } from './api'

/** The form's values. discount_value is the text the admin types; group_id is '' for none. */
export type PromotionFormValues = {
  group_id: string
  name: string
  discount_type: DiscountType
  discount_value: string
  starts_at: string
  ends_at: string
  item_ids: ChosenItems
}

export const parseDiscount = (type: DiscountType, text: string) =>
  type === 'fixed' ? parseCents(text) : /^\s*\d{1,3}\s*%?\s*$/.test(text) ? parseInt(text, 10) : undefined

export const validatePromotion = (input: PromotionFormValues): FieldErrors<PromotionFormValues> => {
  const errors: FieldErrors<PromotionFormValues> = {}
  const name = nameError(input.name)
  if (name) errors.name = name

  const discount = parseDiscount(input.discount_type, input.discount_value)
  const percent = input.discount_type === 'percent'
  if (isBlank(input.discount_value)) errors.discount_value = 'Discount is required.'
  else if (discount === undefined)
    errors.discount_value = percent ? 'Enter a whole percentage like 15.' : 'Enter an amount like 2.50.'
  else if (discount === 0) errors.discount_value = 'Discount must be more than 0.'
  else if (percent && discount > 100) errors.discount_value = 'Discount must be 100% or less.'
  else if (discount > 100_000_00) errors.discount_value = 'Discount must be $100,000 or less.'

  if (!input.starts_at) errors.starts_at = 'Start is required.'
  if (!input.ends_at) errors.ends_at = 'End is required.'
  // Written like this, the later time is also the "larger" text.
  else if (input.starts_at && input.ends_at <= input.starts_at) errors.ends_at = 'End must be after the start.'

  if (Object.keys(input.item_ids).length === 0) errors.item_ids = 'Choose at least one item.'
  return errors
}
