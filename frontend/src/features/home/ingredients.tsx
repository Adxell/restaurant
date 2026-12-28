import { Link } from '@tanstack/react-router'
import { CheckIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Drawing } from '@/components/drawing'
import { AddToCart } from '@/features/cart/add-to-cart'
import type { MenuItem } from '@/features/menu/api'
import { DishPhoto } from '@/features/menu/dish-photo'
import { DishVideo } from '@/features/menu/dish-video'
import { Price } from '@/features/menu/price'
import { videoLabels } from '@/features/menu/video-labels'
import { isTakenApart } from './sections'
import { section, title, wideButton } from './styles'

const firstVideo = 'margherita-pizza.mp4'

export const Ingredients = ({ items }: { items: MenuItem[] }) => {
  const [chosenId, setChosenId] = useState<number>()
  const [failedIds, setFailedIds] = useState<number[]>([])
  const dishes = items.filter((item) => isTakenApart(item) && !failedIds.includes(item.id))
  const dish =
    dishes.find(({ id }) => id === chosenId) ?? dishes.find(({ video }) => video === firstVideo) ?? dishes[0]
  const picker = useRef<HTMLUListElement>(null)
  const chosen = useRef<HTMLLIElement>(null)

  useEffect(() => {
    if (!picker.current || !chosen.current) return
    picker.current.scrollLeft =
      chosen.current.offsetLeft - (picker.current.clientWidth - chosen.current.offsetWidth) / 2
  }, [dish?.id])

  if (!dish) return null

  return (
    <section
      id="ingredients"
      aria-labelledby="ingredients-title"
      className={`${section} relative isolate grid gap-12 py-20 max-xl:overflow-x-clip sm:gap-32 sm:py-28 lg:grid-cols-[1fr_1.4fr] lg:gap-16`}
    >
      <Drawing name="garlic" className="top-3 -right-6 w-24 -rotate-6 xl:top-auto xl:right-auto xl:bottom-8 xl:left-[5%] xl:w-44" />
      <div className="flex flex-col items-start">
        <h2 id="ingredients-title" className={title}>
          See what’s in it
        </h2>
        <p className="mt-5 max-w-[40ch] leading-relaxed text-balance text-muted-foreground">
          Pick a dish and watch it come apart, one ingredient at a time.
        </p>
        <h3 className="mt-8 text-2xl">
          <Link
            to="/menu/$dishId"
            params={{ dishId: String(dish.id) }}
            className="underline-offset-4 hover:underline"
          >
            {dish.name}
          </Link>
        </h3>
        <ul aria-label={`Ingredients of ${dish.name}`} className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3">
          {videoLabels[dish.video]?.map(({ text }) => (
            <li key={text} className="flex items-center gap-2.5 text-sm">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <CheckIcon aria-hidden className="size-3" strokeWidth={3} />
              </span>
              {text}
            </li>
          ))}
        </ul>
        <p className="mt-6 mb-4 text-xl">
          <Price cents={dish.price_cents} discountCents={dish.promotion?.discount_cents} />
        </p>
        <AddToCart product={{ menu_item_id: dish.id }} name={dish.name} isAvailable className={wideButton} />
      </div>
      <div className="min-w-0 self-center lg:pt-14">
        <div className="relative">
          <div className="absolute top-1/2 left-1/2 -z-10 aspect-square w-[78%] -translate-1/2 rounded-full bg-linear-to-br from-[#fb7a1c] to-[#ea4f26] max-sm:hidden" />
          <div className="overflow-hidden rounded-[4rem_1.5rem_4rem_1rem] shadow-2xl shadow-foreground/25 max-sm:rounded-[2rem_0.75rem_2rem_0.5rem]">
            <DishVideo key={dish.id} item={dish} onError={() => setFailedIds((ids) => [...ids, dish.id])} />
          </div>
        </div>
        <ul
          ref={picker}
          aria-label="Pick a dish"
          className="relative mt-5 flex gap-3 overflow-x-auto p-1 motion-safe:scroll-smooth sm:mt-32 sm:justify-center lg:mt-24"
        >
          {dishes.map((item) => (
            <li
              key={item.id}
              ref={item === dish ? chosen : undefined}
              className="w-14 shrink-0 sm:w-auto sm:max-w-16 sm:flex-1 sm:shrink"
            >
              <button
                type="button"
                aria-label={item.name}
                aria-pressed={item === dish}
                title={item.name}
                onClick={() => setChosenId(item.id)}
                className="block w-full cursor-pointer rounded-full ring-foreground ring-offset-2 outline-none hover:ring-2 focus-visible:ring-4 focus-visible:ring-ring not-focus-visible:aria-pressed:ring-2"
              >
                <DishPhoto
                  image={item.image}
                  className="aspect-square overflow-hidden rounded-full [&>img]:scale-125"
                />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
