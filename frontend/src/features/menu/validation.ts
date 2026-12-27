import { parseCents } from '@/lib/money'
import { descriptionError, type FieldErrors, isBlank, nameError } from '@/lib/validation'
import type { ChosenItems } from './item-checklist'

/** The form's values. price_cents is the text the admin types, in dollars. */
export type ItemFormValues = { name: string; description: string; price_cents: string }

export const validateItem = (input: ItemFormValues): FieldErrors<ItemFormValues> => {
  const errors: FieldErrors<ItemFormValues> = {}
  const name = nameError(input.name)
  const description = descriptionError(input.description)
  if (name) errors.name = name
  if (description) errors.description = description

  const cents = parseCents(input.price_cents)
  if (isBlank(input.price_cents)) errors.price_cents = 'Price is required.'
  else if (cents === undefined) errors.price_cents = 'Enter a price like 12.50.'
  else if (cents === 0) errors.price_cents = 'Price must be more than $0.'
  else if (cents > 100_000_00) errors.price_cents = 'Price must be $100,000 or less.'
  return errors
}

export type ComboFormValues = ItemFormValues & { items: ChosenItems }

export const validateCombo = (input: ComboFormValues): FieldErrors<ComboFormValues> => {
  const errors: FieldErrors<ComboFormValues> = validateItem(input)
  const quantities = Object.values(input.items)
  if (quantities.reduce((sum, n) => sum + n, 0) < 2) errors.items = 'Choose at least two items, or two of the same.'
  else if (quantities.length > 20) errors.items = 'A combo can have at most 20 different items.'
  return errors
}
