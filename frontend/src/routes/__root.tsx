import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, useMatchRoute } from '@tanstack/react-router'
import { SiteHeader } from '@/components/site-header'
import { Background } from '@/features/home/background'
import { cn } from '@/lib/utils'

const Layout = () => {
  const isHome = useMatchRoute()({ to: '/' })
  return (
    <div className={cn('min-h-svh bg-background text-foreground', isHome && 'landing relative isolate')}>
      {isHome && <Background />}
      <SiteHeader isWide={Boolean(isHome)} />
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
