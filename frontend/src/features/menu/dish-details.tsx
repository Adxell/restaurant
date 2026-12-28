import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeftIcon } from 'lucide-react'
import { useState } from 'react'
import { QueryError } from '@/components/query-error'
import { Badge } from '@/components/ui/badge'
import { AddToCart } from '@/features/cart/add-to-cart'
import { usePageTitle } from '@/hooks/use-page-title'
import { type MenuItem, menuQuery } from './api'
import { DishPhoto } from './dish-photo'
import { DishVideo } from './dish-video'
import { Price, PromotionNote } from './price'

export const DishDetails = ({ dishId }: { dishId: string }) => {
  const menu = useQuery(menuQuery)
  const item = menu.data?.items.find(({ id }) => String(id) === dishId)
  return (
    <div className="space-y-4">
      <Link to="/menu" className="-mt-2 inline-flex items-center gap-1.5 py-2 text-sm underline-offset-4 hover:underline">
        <ArrowLeftIcon className="size-4" /> Back to menu
      </Link>
      {item ? (
        <Dish item={item} />
      ) : menu.isPending ? (
        <p role="status">Loading the dish…</p>
      ) : menu.data ? (
        <p>This dish isn't on the menu.</p>
      ) : (
        <QueryError message="The dish couldn't be loaded." onRetry={() => menu.refetch()} />
      )}
    </div>
  )
}

const Dish = ({ item }: { item: MenuItem }) => {
  usePageTitle(item.name)
  const [videoFailed, setVideoFailed] = useState(false)
  return (
    <article className="space-y-6">
      <div className="overflow-hidden rounded-xl">
        {item.video && !videoFailed ? (
          <DishVideo item={item} onError={() => setVideoFailed(true)} />
        ) : (
          <DishPhoto image={item.image} className="aspect-video" />
        )}
      </div>
      <div className="flex flex-col items-start gap-2">
        <div className="flex w-full flex-wrap items-start justify-between gap-x-4 text-3xl sm:text-4xl">
          <h1 className="min-w-0 break-words">{item.name}</h1>
          <Price cents={item.price_cents} discountCents={item.promotion?.discount_cents} />
        </div>
        {item.description && (
          <p className="break-words whitespace-pre-line text-muted-foreground">{item.description}</p>
        )}
        {!item.is_available && <Badge variant="secondary">Unavailable</Badge>}
        <PromotionNote promotion={item.promotion} />
        <AddToCart product={{ menu_item_id: item.id }} name={item.name} isAvailable={item.is_available} />
      </div>
    </article>
  )
}
