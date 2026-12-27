import { formatCents } from '@/lib/money'
import type { Totals } from './api'

export const OrderTotals = ({ totals }: { totals: Totals }) => {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
      {totals.discount_cents > 0 && (
        <>
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="text-right">{formatCents(totals.subtotal_cents)}</dd>
          <dt className="text-muted-foreground">Discounts</dt>
          <dd className="text-right">−{formatCents(totals.discount_cents)}</dd>
        </>
      )}
      <dt className="font-heading text-xl">Total</dt>
      <dd className="text-right font-heading text-xl">{formatCents(totals.total_cents)}</dd>
    </dl>
  )
}
