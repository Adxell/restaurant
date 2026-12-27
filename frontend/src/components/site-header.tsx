import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ShoppingCartIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { logout, setCurrentUser, useMe } from '@/features/auth/api'
import { cart, useCart } from '@/features/cart/cart'
import { cn } from '@/lib/utils'

export const SiteHeader = ({ isWide = false }: { isWide?: boolean }) => {
  const me = useMe()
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
          'mx-auto flex h-14 items-center px-4 max-sm:**:data-[slot=button]:px-2 sm:gap-2',
          isWide ? 'max-w-[90rem] sm:px-8' : 'max-w-5xl',
        )}
      >
        <Link to="/" className="mr-auto font-heading text-lg sm:text-xl">
          Restaurant
        </Link>
        <Button variant="ghost" className="max-[380px]:hidden" asChild>
          <Link to="/menu">Menu</Link>
        </Button>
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
