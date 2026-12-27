export type FieldErrors<T> = Partial<Record<keyof T, string>>

// Invisible characters such as zero-width spaces also count as blank.
export const isBlank = (value: string) => !/[^\s\p{C}]/u.test(value)

export const nameError = (name: string) => {
  if (isBlank(name)) return 'Name is required.'
  if ([...name.trim()].length > 100) return 'Name must be 100 characters or fewer.'
}

export const descriptionError = (description: string) => {
  if ([...description.trim()].length > 500) return 'Description must be 500 characters or fewer.'
}
