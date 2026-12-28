import { Link } from '@tanstack/react-router'
import { PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMe } from '@/features/auth/api'
import { cart, maxQuantity, type Product, productKey, useCart } from './cart'

type Props = { product: Product; name: string; isAvailable: boolean; className?: string }

export const AddToCart = ({ product, name, isAvailable, className }: Props) => {
  const me = useMe()
  const quantity = useCart().find((line) => productKey(line) === productKey(product))?.quantity ?? 0
  if (!isAvailable || me.data?.role === 'admin') return null
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <Button
        className={className}
        aria-label={`Add ${name} to cart`}
        disabled={quantity >= maxQuantity}
        onClick={() => cart.set(product, quantity + 1)}
      >
        <PlusIcon /> Add to cart
      </Button>
      <span role="status" className="text-sm text-muted-foreground">
        {quantity > 0 && `${quantity} in cart`}
      </span>
      {quantity > 0 && (
        <Link to="/cart" className="py-2 text-sm font-medium underline underline-offset-4">
          View cart
        </Link>
      )}
    </div>
  )
}
