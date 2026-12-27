import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ShoppingCartIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { logout, setCurrentUser, useMe } from '@/features/auth/api'
import { cart, useCart } from '@/features/cart/cart'
import { useHomeSections } from '@/features/home/sections'
import { cn } from '@/lib/utils'

const sections = [
  { hash: 'dishes', name: 'Special dishes' },
  { hash: 'ingredients', name: 'Ingredients' },
  { hash: 'steps', name: 'How to order' },
] as const

const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden className="size-7 max-[350px]:hidden sm:size-8">
    <path className="fill-brand" d="M2 16h28c0 8-6 14-14 14S2 24 2 16Z" />
    <path className="fill-white/40" d="M16 16h14c0 8-6 14-14 14 5-3 6-9 0-14Z" />
    <g className="fill-none stroke-brand" strokeWidth={1.8}>
      <circle cx="12" cy="10" r="2.6" />
      <circle cx="19.5" cy="8.5" r="3.4" />
      <circle cx="16" cy="2.6" r="1.6" />
    </g>
  </svg>
)

export const SiteHeader = ({ isHome }: { isHome: boolean }) => {
  const me = useMe()
  const shown = useHomeSections(isHome)
  const inCart = useCart().reduce((sum, line) => sum + line.quantity, 0)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      // Leave the page first, so its data is no longer in use when cleared.
      await navigate({ to: '/' })
      await setCurrentUser(queryClient, null)
      cart.clear()
    },
  })

  return (
    <header>
      <div
        className={cn(
          'mx-auto flex h-20 items-center px-4 max-sm:**:data-[slot=button]:px-2 sm:gap-2',
          isHome ? 'max-w-6xl' : 'max-w-5xl',
        )}
      >
        <Link to="/" className="mr-auto flex items-center gap-1.5 text-lg font-bold sm:gap-2 sm:text-xl">
          <Logo /> restaurant
        </Link>
        <Button variant="ghost" className="max-[400px]:hidden" asChild>
          <Link to="/menu">Menu</Link>
        </Button>
        {isHome &&
          sections.filter(({ hash }) => shown[hash]).map(({ hash, name }) => (
            <Button key={hash} variant="ghost" className="max-lg:hidden" asChild>
              <Link to="/" hash={hash}>
                {name}
              </Link>
            </Button>
          ))}
        {me.data?.role === 'admin' ? (
          <Button variant="ghost" asChild>
            <Link to="/admin">Admin</Link>
          </Button>
        ) : (
          !me.isPending && (
            <>
              {me.data && (
                <Button variant="ghost" asChild>
                  <Link to="/orders">Orders</Link>
                </Button>
              )}
              <Button variant="ghost" asChild>
                <Link to="/cart" aria-label={`Cart, ${inCart} ${inCart === 1 ? 'item' : 'items'}`}>
                  <ShoppingCartIcon /> {inCart > 0 && <span className="tabular-nums">{inCart}</span>}
                </Link>
              </Button>
            </>
          )
        )}
        {me.data ? (
          <>
            <span className="hidden max-w-32 truncate sm:inline text-sm text-muted-foreground">{me.data.first_name}</span>
            <Button variant="outline" disabled={logoutMutation.isPending} onClick={() => logoutMutation.mutate()}>
              {logoutMutation.isError ? 'Try logging out again' : 'Log out'}
            </Button>
          </>
        ) : (
          !me.isPending && (
            <>
              <Button variant="ghost" asChild>
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild>
                <Link to="/register">Register</Link>
              </Button>
            </>
          )
        )}
      </div>
    </header>
  )
}
