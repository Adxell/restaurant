import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { meQuery } from '@/features/auth/api'

const CustomerLayout = () => {
  const { isCustomer } = Route.useRouteContext()
  return isCustomer ? <Outlet /> : <p>Only customers can place orders. You're logged in as an admin.</p>
}

export const Route = createFileRoute('/_customer')({
  beforeLoad: async ({ context, location }) => {
    const user = await context.queryClient.fetchQuery(meQuery)
    if (!user) throw redirect({ to: '/login', search: { redirect: location.href } })
    return { isCustomer: user.role === 'customer' }
  },
  component: CustomerLayout,
})
