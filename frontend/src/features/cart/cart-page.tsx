import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { MinusIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useRef } from 'react'
import { FormError } from '@/components/form-error'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Price } from '@/features/menu/price'
import { lineTotal, placeOrder, quoteQuery } from '@/features/orders/api'
import { LineDetails } from '@/features/orders/line-details'
import { OrderTotals } from '@/features/orders/order-totals'
import { usePageTitle } from '@/hooks/use-page-title'
import { ApiError } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { cart, maxQuantity, type Product, productKey, useCart } from './cart'

export const CartPage = () => {
  usePageTitle('Your cart')
  const heading = useRef<HTMLHeadingElement>(null)
  const lines = useCart()
  const quote = useQuery(quoteQuery(lines))
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const order = useMutation({
    mutationFn: placeOrder,
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: ['orders'] })
      // Leave first, so the empty cart doesn't flash.
      await navigate({ to: '/orders/$orderId', params: { orderId: String(id) } })
      cart.clear()
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) quote.refetch()
    },
  })

  if (lines.length === 0) {
    return (
      <div className="space-y-4">
        <h1 ref={heading} tabIndex={-1} className="text-4xl outline-none">
        Your cart
      </h1>
        <p className="text-muted-foreground">Your cart is empty.</p>
        <Button asChild>
          <Link to="/menu">See the menu</Link>
        </Button>
      </div>
    )
  }

  const setQuantity = (product: Product, quantity: number) => {
    order.reset()
    cart.set(product, quantity)
  }
  const items = new Map(quote.data?.lines.map((line) => [productKey(line), line]))
  const hasUnavailable = lines.some((line) => items.get(productKey(line))?.is_available === false)
  const upToDate = quote.data && !quote.isPlaceholderData && !quote.isFetching
  const busy = order.isPending || order.isSuccess

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 ref={heading} tabIndex={-1} className="text-4xl outline-none">
        Your cart
      </h1>
      {!quote.data ? (
        quote.isPending ? (
          <p role="status">Loading your cart…</p>
        ) : (
          <QueryError message="Your cart couldn't be loaded." onRetry={() => quote.refetch()} />
        )
      ) : (
        <>
          <ul className="divide-y rounded-xl border bg-card">
            {lines.map((line) => {
              const { quantity } = line
              const item = items.get(productKey(line))
              if (!item) return null
              return (
                <li key={productKey(line)} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                  <div className="min-w-32 flex-1">
                    <p className="font-heading text-base font-bold break-words">{item.name}</p>
                    {item.is_available ? (
                      <p className="text-sm text-muted-foreground">
                        <Price cents={item.unit_price_cents} discountCents={item.unit_discount_cents} /> each
                      </p>
                    ) : (
                      <p className="text-sm text-destructive">No longer available. Remove it to order.</p>
                    )}
                    <LineDetails line={item} />
                  </div>
                  <div className="flex items-center gap-1">
                    {item.is_available && (
                      <>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label={`One less ${item.name}`}
                          disabled={busy || quantity <= 1}
                          onClick={() => setQuantity(line, quantity - 1)}
                        >
                          <MinusIcon />
                        </Button>
                        <span role="status" className="w-8 text-center tabular-nums">
                          {quantity}
                        </span>
                        <Button
                          variant="outline"
                          size="icon"
                          aria-label={`One more ${item.name}`}
                          disabled={busy || quantity >= maxQuantity}
                          onClick={() => setQuantity(line, quantity + 1)}
                        >
                          <PlusIcon />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${item.name}`}
                      disabled={busy}
                      onClick={() => {
                        // The button disappears, and would leave the keyboard nowhere.
                        heading.current?.focus({ preventScroll: true })
                        setQuantity(line, 0)
                      }}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                  {item.is_available && (
                    <span className="ml-auto min-w-20 text-right font-semibold tabular-nums">
                      {formatCents(lineTotal({ ...item, quantity }))}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          <OrderTotals totals={quote.data} />
          {quote.isError && !quote.isFetching && (
            <QueryError message="The total couldn't be updated." onRetry={() => quote.refetch()} />
          )}
          <FormError error={order.error} />
          <Button
            size="lg"
            className="w-full"
            disabled={!upToDate || quote.isError || hasUnavailable || busy}
            onClick={() => order.mutate({ lines, expected_total_cents: quote.data.total_cents, request_key: cart.requestKey() })}
          >
            {busy ? 'Placing your order…' : 'Place order'}
          </Button>
        </>
      )}
    </div>
  )
}
