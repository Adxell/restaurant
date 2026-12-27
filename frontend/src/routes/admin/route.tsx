import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { meQuery } from '@/features/auth/api'

const AdminLayout = () => {
  const { isAdmin } = Route.useRouteContext()
  if (!isAdmin) return <p>You don't have access to this page.</p>
  return (
    <div className="space-y-6">
      <nav aria-label="Admin" className="flex flex-wrap gap-1 border-b pb-3">
        <Button variant="ghost" className="aria-[current=page]:bg-secondary" asChild>
          <Link to="/admin/orders">Orders</Link>
        </Button>
        <Button variant="ghost" className="aria-[current=page]:bg-secondary" asChild>
          <Link to="/admin/menu">Menu items</Link>
        </Button>
        <Button variant="ghost" className="aria-[current=page]:bg-secondary" asChild>
          <Link to="/admin/combos">Combos</Link>
        </Button>
        <Button variant="ghost" className="aria-[current=page]:bg-secondary" asChild>
          <Link to="/admin/promotions">Promotions</Link>
        </Button>
      </nav>
      <Outlet />
    </div>
  )
}

export const Route = createFileRoute('/admin')({
  beforeLoad: async ({ context, location }) => {
    const user = await context.queryClient.fetchQuery(meQuery)
    if (!user) throw redirect({ to: '/login', search: { redirect: location.href } })
    return { isAdmin: user.role === 'admin' }
  },
  component: AdminLayout,
})
