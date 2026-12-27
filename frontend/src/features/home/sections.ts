import { useQuery } from '@tanstack/react-query'
import { type MenuItem, menuQuery } from '@/features/menu/api'

export const isSpecial = (item: MenuItem) => item.is_available
export const isTakenApart = (item: MenuItem) => item.is_available && Boolean(item.video)

export const useHomeSections = (enabled: boolean) => {
  const menu = useQuery({ ...menuQuery, enabled })
  // While the menu loads, assume the sections will be there so the links don't jump.
  const has = (test: (item: MenuItem) => boolean) => menu.data?.items.some(test) ?? !menu.isError
  return { dishes: has(isSpecial), ingredients: has(isTakenApart), steps: true }
}
