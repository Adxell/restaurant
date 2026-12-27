import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createColumnHelper } from '@tanstack/react-table'
import { PlusIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DataTable, type features } from '@/components/data-table'
import { EditDialog } from '@/components/edit-dialog'
import { QueryError } from '@/components/query-error'
import { RemoveDialog } from '@/components/remove-dialog'
import { RowActions } from '@/components/row-actions'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { usePageTitle } from '@/hooks/use-page-title'
import { formatCents } from '@/lib/money'
import { adminItemsQuery, type MenuItem, refreshMenu, removeItem, setItemAvailable } from './api'
import { ItemForm } from './item-form'

const column = createColumnHelper<typeof features, MenuItem>()

export const AdminMenu = () => {
  usePageTitle('Menu items')
  const queryClient = useQueryClient()
  const items = useQuery(adminItemsQuery)
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null)
  const [removing, setRemoving] = useState<MenuItem | null>(null)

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
        column.accessor('price_cents', {
          header: 'Price',
          cell: ({ row }) => <span className="tabular-nums">{formatCents(row.original.price_cents)}</span>,
        }),
        column.accessor('is_available', {
          header: 'Available',
          cell: ({ row }) => <AvailabilitySwitch item={row.original} />,
        }),
        column.display({
          id: 'actions',
          header: () => <span className="sr-only">Actions</span>,
          cell: ({ row: { original: item } }) => (
            <RowActions name={item.name} onEdit={() => setEditing(item)} onRemove={() => setRemoving(item)} />
          ),
        }),
      ]),
    [],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Menu items</h1>
        <Button onClick={() => setEditing('new')}>
          <PlusIcon /> Add item
        </Button>
      </div>

      {items.isPending ? (
        <p role="status">Loading…</p>
      ) : !items.data ? (
        <QueryError message="The menu items couldn't be loaded." onRetry={() => items.refetch()} />
      ) : items.data.items.length === 0 ? (
        <p className="text-muted-foreground">No items yet. Add the first one.</p>
      ) : (
        <DataTable
          columns={columns}
          data={items.data.items}
          getRowId={(item) => String(item.id)}
          className="max-md:[&_td:first-child]:col-span-2"
        />
      )}

      {editing && (
        <EditDialog title={editing === 'new' ? 'Add item' : 'Edit item'} onClose={() => setEditing(null)}>
          <ItemForm item={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
        </EditDialog>
      )}
      {removing && (
        <RemoveDialog
          name={removing.name}
          description="It will disappear from the menu. Past orders keep it."
          remove={() => removeItem(removing.id)}
          refresh={() => refreshMenu(queryClient)}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  )
}

const AvailabilitySwitch = ({ item }: { item: MenuItem }) => {
  const queryClient = useQueryClient()
  const mutation = useMutation({ mutationFn: setItemAvailable, onSettled: () => refreshMenu(queryClient) })
  return (
    <div className="flex flex-wrap items-center gap-2 max-md:justify-end">
      <span aria-hidden className="md:hidden">
        Available
      </span>
      <Switch
        aria-label={`${item.name} is available`}
        checked={mutation.isPending ? mutation.variables.is_available : item.is_available}
        disabled={mutation.isPending}
        onCheckedChange={(is_available) => mutation.mutate({ id: item.id, is_available })}
      />
      {mutation.isError && (
        <p role="alert" className="text-destructive">
          Not saved
        </p>
      )}
    </div>
  )
}
