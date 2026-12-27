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
      <dt className="font-heading text-xl font-bold">Total</dt>
      <dd className="text-right text-xl font-semibold">{formatCents(totals.total_cents)}</dd>
    </dl>
  )
}
