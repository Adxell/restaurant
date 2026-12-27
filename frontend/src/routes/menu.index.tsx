import { createFileRoute } from '@tanstack/react-router'
import { MenuList } from '@/features/menu/menu-list'
import { usePageTitle } from '@/hooks/use-page-title'

const Menu = () => {
  usePageTitle('Menu')
  return (
    <div className="space-y-4">
      <h1 className="text-4xl">Menu</h1>
      <MenuList />
    </div>
  )
}

export const Route = createFileRoute('/menu/')({ component: Menu })
