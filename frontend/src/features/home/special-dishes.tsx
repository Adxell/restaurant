import { Link } from '@tanstack/react-router'
import { Drawing } from '@/components/drawing'
import type { Combo, MenuItem } from '@/features/menu/api'
import { DishPhoto } from '@/features/menu/dish-photo'
import { ComboCard, grid, ItemCard } from '@/features/menu/menu-list'
import { formatCents } from '@/lib/money'
import { isSpecial } from './sections'
import { section, title } from './styles'

const DishCard = ({ item }: { item: MenuItem }) => (
  <li className="relative mt-16 flex flex-col items-center rounded-[2.5rem_0.75rem_2.5rem_0.4rem] border-2 border-white px-3 pb-6 sm:px-5 sm:pb-8 text-center transition-colors hover:bg-white has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
    <div className="relative -mt-16 w-28 sm:w-40">
      <DishPhoto image={item.image} className="aspect-square overflow-hidden rounded-full [&>img]:scale-125" />
      <span className="absolute top-2 -right-2 flex h-12 min-w-12 items-center justify-center rounded-full bg-foreground px-1 text-xs font-semibold sm:top-4 sm:-right-4 sm:h-14 sm:min-w-14 sm:px-1.5 sm:text-[0.8rem] text-background tabular-nums shadow-lg">
        {formatCents(item.price_cents - (item.promotion?.discount_cents ?? 0))}
      </span>
    </div>
    <h3 className="mt-4 text-lg sm:mt-6 sm:text-xl">
      <Link
        to="/menu/$dishId"
        params={{ dishId: String(item.id) }}
        className="outline-none after:absolute after:inset-0"
      >
        {item.name}
      </Link>
    </h3>
    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
  </li>
)

export const SpecialDishes = ({ items }: { items: MenuItem[] }) => {
  const dishes = items
    .filter(isSpecial)
    .toSorted((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)))
    .slice(0, 4)
  if (dishes.length === 0) return null
  return (
    <section id="dishes" aria-labelledby="dishes-title" className={`${section} relative isolate py-20 sm:py-24`}>
      <Drawing name="basil" className="top-8 left-[12%] w-52 -rotate-12 max-sm:hidden" />
      <Drawing name="rosemary" className="top-6 right-[14%] w-36 rotate-6 max-sm:hidden" />
      <Drawing name="garlic" className="right-0 -bottom-4 w-36 rotate-12 max-sm:hidden" />
      <h2 id="dishes-title" className={`${title} text-center`}>
        Our special dishes
      </h2>
      <p className="mx-auto mt-4 max-w-[44ch] text-center text-muted-foreground">
        Open any dish to see what it’s made of.
      </p>
      <ul className="mt-12 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4">
        {dishes.map((item) => (
          <DishCard key={item.id} item={item} />
        ))}
      </ul>
    </section>
  )
}

export const Offers = ({ items, combos }: { items: MenuItem[]; combos: Combo[] }) => {
  const promoted = items.filter((item) => item.promotion && item.is_available)
  const available = combos.filter((combo) => combo.is_available)
  if (promoted.length + available.length === 0) return null
  return (
    <section aria-labelledby="offers" className={`${section} space-y-8 pb-20 sm:pb-24`}>
      <h2 id="offers" className={title}>
        Combos and offers
      </h2>
      <ul className={grid}>
        {available.map((combo) => (
          <ComboCard key={combo.id} combo={combo} />
        ))}
        {promoted.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </ul>
    </section>
  )
}
