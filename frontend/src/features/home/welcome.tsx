import { Link } from '@tanstack/react-router'
import pizza from '@/assets/dishes/pizza.webp'
import leaf from '@/assets/drawings/basil-leaf.svg'
import { Drawing } from '@/components/drawing'
import { Button } from '@/components/ui/button'
import { section, title, wideButton } from './styles'

const Leaf = ({ className }: { className: string }) => (
  <img src={leaf} alt="" className={`absolute drop-shadow-lg ${className}`} />
)

export const Welcome = () => (
  <section
    aria-labelledby="welcome"
    className={`${section} relative isolate grid items-center gap-14 pt-8 pb-28 lg:grid-cols-[1.25fr_1fr]`}
  >
    <Drawing name="basil" className="top-0 left-[52%] w-52 rotate-45 max-lg:hidden" />
    <Drawing name="rosemary" className="right-0 -bottom-6 w-52 -rotate-45 max-lg:hidden" />
    <div className="relative px-6 py-10">
      <img src={pizza} alt="" className="w-full drop-shadow-[0_24px_28px_rgb(16_26_36/0.35)]" />
      <Leaf className="top-0 right-2 w-28 -rotate-12 sm:w-36" />
      <Leaf className="top-[42%] -left-2 w-20 -rotate-[75deg] sm:w-28" />
      <Leaf className="bottom-0 left-[14%] w-24 rotate-[40deg] sm:w-32" />
      <Leaf className="right-[22%] bottom-3 w-20 rotate-[70deg] sm:w-24" />
    </div>
    <div>
      <h2 id="welcome" className={title}>
        Welcome to our restaurant
      </h2>
      <p className="mt-5 max-w-[42ch] leading-relaxed text-muted-foreground">
        Look through the menu, build your order and send it straight to the kitchen. You’ll see when it’s accepted, being
        prepared and ready.
      </p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Button variant="dark" className={wideButton} asChild>
          <Link to="/menu">Menu</Link>
        </Button>
        <Button className={wideButton} asChild>
          <Link to="/" hash="steps">
            How to order
          </Link>
        </Button>
      </div>
    </div>
  </section>
)
