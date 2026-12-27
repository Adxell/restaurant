import { Link } from '@tanstack/react-router'
import salad from '@/assets/dishes/salad.webp'
import { Drawing } from '@/components/drawing'
import { Button } from '@/components/ui/button'
import { DishPhoto } from '@/features/menu/dish-photo'
import { useHomeSections } from './sections'
import { section, wideButton } from './styles'

const RoundText = () => (
  <svg viewBox="0 0 100 100" aria-hidden className="mb-8 size-20 fill-foreground max-lg:hidden">
    <path id="round-text" d="M50 14a36 36 0 1 1-.01 0" fill="none" />
    <text className="text-[10.5px] font-bold tracking-[0.24em]">
      <textPath href="#round-text">DELICIOUS FOOD • TO ORDER •</textPath>
    </text>
  </svg>
)

export const Hero = () => {
  const { ingredients } = useHomeSections(true)
  return (
    <section aria-labelledby="hero" className="relative isolate overflow-x-clip">
      <div className={`${section} grid items-center gap-14 pt-8 pb-24 lg:grid-cols-[1fr_30rem] lg:gap-24 lg:pt-12`}>
        <div>
          <RoundText />
          <h1 id="hero" className="text-5xl leading-[1.05] text-balance sm:text-6xl lg:text-7xl">
            We provide the best food for you
          </h1>
          <p className="mt-6 max-w-[42ch] leading-relaxed text-muted-foreground">
            See every ingredient before you choose, order in a few clicks and follow your order until it’s ready.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Button className={wideButton} asChild>
              <Link to="/menu">Menu</Link>
            </Button>
            {ingredients && (
              <Button variant="dark" className={wideButton} asChild>
                <Link to="/" hash="ingredients">
                  See what’s in it
                </Link>
              </Button>
            )}
          </div>
        </div>
        <div className="relative ml-auto w-[82%] sm:w-[26rem] lg:w-full">
          <Drawing name="rosemary" className="-top-20 -left-28 w-40 -rotate-[70deg] sm:w-48" />
          <Drawing name="basil" className="-top-24 -right-20 w-52 rotate-12 sm:w-64" />
          <Drawing name="rosemary" className="-right-24 -bottom-4 w-44 rotate-12 sm:w-52" />
          <DishPhoto
            image="classic-burger.jpg"
            className="aspect-[4/5] overflow-hidden rounded-[5rem_2.5rem_5rem_1.5rem]"
          />
          <img
            src={salad}
            alt=""
            className="absolute -bottom-10 -left-[24%] w-[68%] drop-shadow-[0_18px_22px_rgb(16_26_36/0.35)]"
          />
        </div>
      </div>
    </section>
  )
}
