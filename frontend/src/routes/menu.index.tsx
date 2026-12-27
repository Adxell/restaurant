import { createFileRoute } from '@tanstack/react-router'
import { MenuList } from '@/features/menu/menu-list'

export const Route = createFileRoute('/menu/')({
  component: () => (
    <div className="space-y-4">
      <h1 className="text-4xl">Menu</h1>
      <MenuList />
    </div>
  ),
})
