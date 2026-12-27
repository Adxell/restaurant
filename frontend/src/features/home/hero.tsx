import { Link } from '@tanstack/react-router'
import { type CSSProperties, useState } from 'react'
import { Button } from '@/components/ui/button'
import { AddToCart } from '@/features/cart/add-to-cart'
import type { MenuItem } from '@/features/menu/api'
import { DishPhoto } from '@/features/menu/dish-photo'
import { DishVideo } from '@/features/menu/dish-video'
import { Price } from '@/features/menu/price'
import { cn } from '@/lib/utils'
import { defaultColor, dishColors } from './dish-colors'

const firstVideo = 'margherita-pizza.mp4'

export const Hero = ({ items }: { items: MenuItem[] }) => {
  const [chosenId, setChosenId] = useState<number>()
  const [failedIds, setFailedIds] = useState<number[]>([])
  const dishes = items.filter((item) => item.video && item.is_available && !failedIds.includes(item.id))
  const dish =
    dishes.find(({ id }) => id === chosenId) ?? dishes.find(({ video }) => video === firstVideo) ?? dishes[0]
  const { background, text } = (dish && dishColors[dish.video]) ?? defaultColor

  // The buttons and prices inside take their colors from these variables.
  const colors = {
    backgroundColor: background,
    color: text,
    '--primary': text,
    '--primary-foreground': background,
    '--muted-foreground': text,
    '--ring': text,
  } as CSSProperties

  return (
    <section
      aria-labelledby="hero"
      style={colors}
      className="overflow-hidden transition-colors duration-700 motion-reduce:transition-none"
    >
      <div className="mx-auto max-w-[90rem] space-y-6 px-4 py-8 sm:px-8 lg:space-y-8">
        <h1
          id="hero"
          className="font-display text-[clamp(3rem,17.5vw,7rem)] leading-[0.88] tracking-tight text-balance lg:text-[clamp(7rem,11.2vw,10.5rem)] lg:whitespace-nowrap"
        >
          See what’s in it.
        </h1>
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:grid-rows-[auto_1fr] lg:gap-x-10">
          <div className="space-y-4">
            <p className="max-w-[34ch] text-lg leading-snug">
              {dish
                ? 'Pick a dish and watch it come apart, one ingredient at a time. Then order it here.'
                : 'Look through the menu and order here.'}
            </p>
            <Button size="lg" variant={dish ? 'link' : 'default'} className={cn(dish && 'px-0 underline')} asChild>
              <Link to="/menu">See the full menu</Link>
            </Button>
          </div>
          {dish && (
            <div className="min-w-0 space-y-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <div className="overflow-hidden rounded-xl">
                <DishVideo key={dish.id} item={dish} onError={() => setFailedIds((ids) => [...ids, dish.id])} />
              </div>
              <ul aria-label="Pick a dish" className="-m-1 flex gap-2 overflow-x-auto p-1">
                {dishes.map((item) => (
                  <li key={item.id} className="w-20 shrink-0 lg:w-auto lg:flex-1 lg:shrink">
                    <button
                      type="button"
                      aria-label={item.name}
                      aria-pressed={item === dish}
                      title={item.name}
                      onClick={() => setChosenId(item.id)}
                      className="block w-full cursor-pointer overflow-hidden rounded-lg ring-current outline-none hover:ring-2 focus-visible:ring-3 aria-pressed:ring-3"
                    >
                      <DishPhoto image={item.image} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {dish && (
            <div className="space-y-3 self-end">
              <h2 className="font-display text-3xl leading-none">
                <Link
                  to="/menu/$dishId"
                  params={{ dishId: String(dish.id) }}
                  className="underline-offset-4 hover:underline"
                >
                  {dish.name}
                </Link>
              </h2>
              <p className="max-w-[36ch]">{dish.description}</p>
              <p className="text-xl font-semibold">
                <Price cents={dish.price_cents} discountCents={dish.promotion?.discount_cents} />
              </p>
              <AddToCart product={{ menu_item_id: dish.id }} name={dish.name} isAvailable />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
