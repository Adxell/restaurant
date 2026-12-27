import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createColumnHelper } from '@tanstack/react-table'
import { PlusIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DataTable, type features } from '@/components/data-table'
import { EditDialog } from '@/components/edit-dialog'
import { QueryError } from '@/components/query-error'
import { RemoveDialog } from '@/components/remove-dialog'
import { RowActions } from '@/components/row-actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/use-page-title'
import { formatCents } from '@/lib/money'
import { adminCombosQuery, type Combo, comboContents, refreshMenu, removeCombo } from './api'
import { ComboForm } from './combo-form'

const column = createColumnHelper<typeof features, Combo>()

export const AdminCombos = () => {
  usePageTitle('Combos')
  const queryClient = useQueryClient()
  const combos = useQuery(adminCombosQuery)
  const [editing, setEditing] = useState<Combo | 'new' | null>(null)
  const [removing, setRemoving] = useState<Combo | null>(null)

  const columns = useMemo(
    () =>
      column.columns([
        column.accessor('name', {
          header: 'Name',
          cell: ({ row }) => (
            <div className="min-w-32 break-words whitespace-normal">
              <p className="font-heading text-base font-bold">{row.original.name}</p>
              <p className="line-clamp-2 text-muted-foreground">{row.original.description}</p>
            </div>
          ),
        }),
        column.accessor('items', {
          header: 'Items',
          cell: ({ row }) => <p className="min-w-40 break-words whitespace-normal">{comboContents(row.original.items)}</p>,
        }),
        column.accessor('price_cents', {
          header: 'Price',
          cell: ({ row }) => <span className="tabular-nums">{formatCents(row.original.price_cents)}</span>,
        }),
        column.accessor('is_available', {
          header: 'Available',
          cell: ({ row }) =>
            row.original.is_available ? (
              <>
                <span className="md:hidden">Available</span>
                <span className="max-md:hidden">Yes</span>
              </>
            ) : (
              <Badge variant="secondary">Item unavailable</Badge>
            ),
        }),
        column.display({
          id: 'actions',
          header: () => <span className="sr-only">Actions</span>,
          cell: ({ row: { original: combo } }) => (
            <RowActions name={combo.name} onEdit={() => setEditing(combo)} onRemove={() => setRemoving(combo)} />
          ),
        }),
      ]),
    [],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Combos</h1>
        <Button onClick={() => setEditing('new')}>
          <PlusIcon /> Add combo
        </Button>
      </div>

      {combos.isPending ? (
        <p role="status">Loading…</p>
      ) : !combos.data ? (
        <QueryError message="The combos couldn't be loaded." onRetry={() => combos.refetch()} />
      ) : combos.data.combos.length === 0 ? (
        <p className="text-muted-foreground">No combos yet. Add the first one.</p>
      ) : (
        <DataTable
          columns={columns}
          data={combos.data.combos}
          getRowId={(combo) => String(combo.id)}
          className="max-md:[&_td:nth-child(-n+2)]:col-span-2 max-md:[&_td:nth-child(4)]:text-right"
        />
      )}

      {editing && (
        <EditDialog title={editing === 'new' ? 'Add combo' : 'Edit combo'} onClose={() => setEditing(null)}>
          <ComboForm combo={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
        </EditDialog>
      )}
      {removing && (
        <RemoveDialog
          name={removing.name}
          description="It will disappear from the menu. Past orders keep it."
          remove={() => removeCombo(removing.id)}
          refresh={() => refreshMenu(queryClient)}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  )
}
