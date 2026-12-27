import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ShoppingCartIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { logout, setCurrentUser, useMe } from '@/features/auth/api'
import { cart, useCart } from '@/features/cart/cart'

export const SiteHeader = () => {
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
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-4 sm:gap-2">
        <Link to="/" className="mr-auto font-semibold">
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
