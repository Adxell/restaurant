import { Link } from '@tanstack/react-router'
import { BellRingIcon, SendIcon, ShoppingCartIcon } from 'lucide-react'
import { Drawing } from '@/components/drawing'
import { Button } from '@/components/ui/button'
import { section, title, wideButton } from './styles'

const steps = [
  {
    icon: ShoppingCartIcon,
    name: 'Choose',
    text: 'Add dishes and combos to your cart. Discounts are already in the total.',
  },
  {
    icon: SendIcon,
    name: 'Order',
    text: 'Log in and send it to the kitchen. If they can’t make it, they’ll tell you why.',
  },
  {
    icon: BellRingIcon,
    name: 'Follow',
    text: 'See when your order is accepted, being prepared and ready. You can cancel until cooking starts.',
  },
]

export const Steps = () => (
  <section id="steps" aria-labelledby="steps-title" className="relative isolate overflow-hidden bg-section">
    <Drawing name="pan" className="-bottom-20 -left-36 w-72 lg:top-10 lg:bottom-auto lg:-left-24 lg:w-[26rem] xl:left-[2%]" />
    <div className={`${section} py-20 text-center sm:py-28`}>
      <h2 id="steps-title" className={title}>
        From menu to kitchen
      </h2>
      <p className="mx-auto mt-4 max-w-[44ch] text-muted-foreground">Ordering takes three steps.</p>
      <ol className="mt-20 grid gap-x-8 gap-y-16 md:grid-cols-3">
        {steps.map(({ icon: Icon, name, text }) => (
          <li key={name} className="rounded-[3rem_1rem_3rem_0.5rem] bg-card px-8 pb-10 shadow-xl shadow-foreground/5">
            <span className="mx-auto -mt-9 flex size-18 items-center justify-center rounded-full bg-foreground text-background">
              <Icon aria-hidden className="size-7" />
            </span>
            <h3 className="mt-6 text-2xl">{name}</h3>
            <p className="mt-3 leading-relaxed text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
      <Button className={`${wideButton} mt-14`} asChild>
        <Link to="/menu">Start an order</Link>
      </Button>
    </div>
  </section>
)
