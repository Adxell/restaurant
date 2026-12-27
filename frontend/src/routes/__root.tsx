import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, useMatchRoute } from '@tanstack/react-router'
import { SiteHeader } from '@/components/site-header'

const Layout = () => {
  const isHome = useMatchRoute()({ to: '/' })
  return (
    <div className="min-h-svh">
      <SiteHeader />
      <main className={isHome ? undefined : 'mx-auto max-w-5xl px-4 py-8'}>
        <Outlet />
      </main>
    </div>
  )
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Layout,
  notFoundComponent: () => <p>Page not found.</p>,
})
