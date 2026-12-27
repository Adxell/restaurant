import { useQuery } from '@tanstack/react-query'
import { QueryError } from '@/components/query-error'
import { FieldError } from '@/components/ui/field'
import { formatCents } from '@/lib/money'
import { adminItemsQuery } from './api'

export type ChosenItems = Record<number, number>

type Props = {
  id: string
  label: string
  value: ChosenItems
  error?: string
  quantities?: boolean
  onValueChange: (value: ChosenItems) => void
}

const upTo20 = Array.from({ length: 20 }, (_, i) => i + 1)

export const ItemChecklist = ({ id, label, value, error, quantities, onValueChange }: Props) => {
  const items = useQuery(adminItemsQuery)
  return (
    <fieldset className="min-w-0 space-y-2" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="text-sm font-medium">{label}</legend>
      {items.isPending ? (
        <p role="status">Loading…</p>
      ) : !items.data ? (
        <QueryError message="The menu items couldn't be loaded." onRetry={() => items.refetch()} />
      ) : (
        <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
          {items.data.items.map((item) => {
            const quantity = value[item.id]
            return (
              <li key={item.id} className="flex min-h-10 items-center gap-3 px-3">
                <label className="flex min-w-0 flex-1 items-center gap-3 py-2">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    checked={quantity !== undefined}
                    onChange={(e) => {
                      const { [item.id]: _, ...others } = value
                      onValueChange(e.target.checked ? { ...others, [item.id]: 1 } : others)
                    }}
                  />
                  <span className="min-w-0 flex-1 break-words">{item.name}</span>
                  <span className="text-muted-foreground tabular-nums">{formatCents(item.price_cents)}</span>
                </label>
                {quantities && quantity !== undefined && (
                  <select
                    aria-label={`Quantity of ${item.name}`}
                    className="h-7 rounded-md border border-input bg-background px-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    value={quantity}
                    onChange={(e) => onValueChange({ ...value, [item.id]: Number(e.target.value) })}
                  >
                    {upTo20.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </fieldset>
  )
}
