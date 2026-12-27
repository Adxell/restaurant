import basil from '@/assets/drawings/basil.svg'
import garlic from '@/assets/drawings/garlic.svg'
import pan from '@/assets/drawings/pan.svg'
import rosemary from '@/assets/drawings/rosemary.svg'
import { cn } from '@/lib/utils'

const drawings = { basil, garlic, pan, rosemary }

export const Drawing = ({ name, className }: { name: keyof typeof drawings; className: string }) => (
  <img
    src={drawings[name]}
    alt=""
    className={cn('pointer-events-none absolute -z-10 opacity-15 mix-blend-multiply select-none', className)}
  />
)
