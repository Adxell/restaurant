import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { QueryError } from '@/components/query-error'
import { Badge } from '@/components/ui/badge'
import { AddToCart } from '@/features/cart/add-to-cart'
import { DishPhoto } from './dish-photo'
import { type Combo, comboContents, type MenuItem, menuQuery } from './api'
import { Price, PromotionNote } from './price'

export const MenuList = () => {
  const menu = useQuery(menuQuery)
  if (menu.isPending) return <p role="status">Loading the menu…</p>
  if (!menu.data) return <QueryError message="The menu couldn't be loaded." onRetry={() => menu.refetch()} />
  const { items, combos } = menu.data
  if (items.length === 0) return <p className="text-muted-foreground">The menu is empty right now.</p>
  return (
    <div className="space-y-8">
      {combos.length > 0 && (
        <section aria-labelledby="combos" className="space-y-3">
          <h2 id="combos" className="text-xl font-semibold">
            Combos
          </h2>
          <ul className={grid}>
            {combos.map((combo) => (
              <ComboCard key={combo.id} combo={combo} />
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="dishes" className="space-y-3">
        <h2 id="dishes" className="text-xl font-semibold">
          Dishes
        </h2>
        <ul className={grid}>
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </ul>
      </section>
    </div>
  )
}

export const grid = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'

export const ItemCard = ({ item }: { item: MenuItem }) => {
  return (
    <li className="relative flex flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <DishPhoto key={item.image} image={item.image} />
      <div className="flex flex-1 flex-col gap-1 p-4">
        <div className="flex items-start justify-between gap-4">
          <h3 className="min-w-0 font-medium break-words">
            {/* The link's ::after covers the card, so a click anywhere opens the dish. */}
            <Link
              to="/menu/$dishId"
              params={{ dishId: String(item.id) }}
              className="outline-none after:absolute after:inset-0"
            >
              {item.name}
            </Link>
          </h3>
          <Price cents={item.price_cents} discountCents={item.promotion?.discount_cents} />
        </div>
        {item.description && (
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{item.description}</p>
        )}
        <PromotionNote promotion={item.promotion} />
        {!item.is_available && <Badge variant="secondary">Unavailable</Badge>}
        <div className="relative z-10 mt-auto self-start pt-2">
          <AddToCart product={{ menu_item_id: item.id }} name={item.name} isAvailable={item.is_available} />
        </div>
      </div>
    </li>
  )
}

export const ComboCard = ({ combo }: { combo: Combo }) => {
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex">
        {combo.items.slice(0, 3).map((item) => (
          <DishPhoto key={item.menu_item_id} image={item.image} className="aspect-auto h-44 min-w-0 flex-1" />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <div className="flex items-start justify-between gap-4">
          <h3 className="min-w-0 font-medium break-words">{combo.name}</h3>
          <Price cents={combo.price_cents} />
        </div>
        <p className="text-sm break-words">{comboContents(combo.items)}</p>
        {combo.description && (
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{combo.description}</p>
        )}
        {!combo.is_available && <Badge variant="secondary">Unavailable</Badge>}
        <div className="mt-auto self-start pt-2">
          <AddToCart product={{ combo_id: combo.id }} name={combo.name} isAvailable={combo.is_available} />
        </div>
      </div>
    </li>
  )
}
