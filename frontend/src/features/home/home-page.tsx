import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { menuQuery } from '@/features/menu/api'
import { ComboCard, grid, ItemCard } from '@/features/menu/menu-list'
import { Hero } from './hero'

const steps = [
  { title: 'Choose', text: 'Add dishes and combos to your cart. Discounts are already in the total.' },
  { title: 'Order', text: "Log in and send it to the kitchen. If they can't make it, they'll tell you why." },
  { title: 'Follow', text: 'See when your order is accepted, being prepared and ready. You can cancel until cooking starts.' },
]

export const HomePage = () => {
  const menu = useQuery(menuQuery)
  if (menu.isPending)
    return (
      <p role="status" className="px-4 py-8 text-center">
        Loading…
      </p>
    )
  const { items = [], combos = [] } = menu.data ?? {}
  const promoted = items.filter((item) => item.promotion && item.is_available)
  const available = combos.filter((combo) => combo.is_available)
  return (
    <>
      <Hero items={items} />
      <div className="mx-auto max-w-5xl space-y-20 px-4 py-16 sm:py-24">
        {!menu.data && <QueryError message="The dishes couldn't be loaded." onRetry={() => menu.refetch()} />}
        {promoted.length + available.length > 0 && (
          <section aria-labelledby="offers" className="space-y-6">
            <h2 id="offers" className="font-display text-4xl sm:text-5xl">
              Better together, or for less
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
        )}
        <section aria-labelledby="steps" className="space-y-8">
          <h2 id="steps" className="font-display text-4xl sm:text-5xl">
            From menu to kitchen
          </h2>
          <ol className="grid gap-8 sm:grid-cols-3">
            {steps.map(({ title, text }) => (
              <li key={title} className="space-y-2 border-t-4 border-foreground pt-4">
                <h3 className="font-display text-2xl">{title}</h3>
                <p className="text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
          <Button size="lg" asChild>
            <Link to="/menu">Start an order</Link>
          </Button>
        </section>
      </div>
    </>
  )
}
