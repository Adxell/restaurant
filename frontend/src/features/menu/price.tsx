import { Badge } from '@/components/ui/badge'
import { formatDateTime } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import type { MenuItem } from './api'

export const Price = ({ cents, discountCents = 0 }: { cents: number; discountCents?: number }) => {
  if (discountCents === 0) return <span className="font-semibold tabular-nums">{formatCents(cents)}</span>
  return (
    <span className="font-semibold tabular-nums">
      <span className="sr-only">Before </span>
      <s className="font-sans text-[0.85em] text-muted-foreground">{formatCents(cents)}</s>{' '}
      <span className="sr-only">, now </span>
      <span>{formatCents(cents - discountCents)}</span>
    </span>
  )
}

export const PromotionNote = ({ promotion }: { promotion: MenuItem['promotion'] }) => {
  if (!promotion) return null
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <Badge className="h-auto max-w-full whitespace-normal">{promotion.name}</Badge>
      <span className="text-muted-foreground">Until {formatDateTime(promotion.ends_at)}</span>
    </p>
  )
}
