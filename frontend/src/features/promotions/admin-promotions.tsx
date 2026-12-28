import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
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
import { adminItemsQuery, refreshMenu } from '@/features/menu/api'
import { usePageTitle } from '@/hooks/use-page-title'
import { formatDateTime } from '@/lib/dates'
import { formatCents } from '@/lib/money'
import { type Group, groupsQuery, type Promotion, promotionsQuery, removeGroup, removePromotion } from './api'
import { GroupForm } from './group-form'
import { PromotionForm } from './promotion-form'

const tabs = { promotions: 'Promotions', groups: 'Groups' } as const
export type PromotionsTab = keyof typeof tabs

export const AdminPromotions = ({ tab }: { tab: PromotionsTab }) => {
  return (
    <div className="space-y-4">
      <nav aria-label="Promotions" className="flex gap-1">
        {(Object.keys(tabs) as PromotionsTab[]).map((value) => (
          <Button key={value} variant={value === tab ? 'secondary' : 'ghost'} size="sm" asChild>
            <Link to="/admin/promotions" search={{ tab: value }} aria-current={value === tab ? 'page' : undefined}>
              {tabs[value]}
            </Link>
          </Button>
        ))}
      </nav>
      {tab === 'groups' ? <Groups /> : <Promotions />}
    </div>
  )
}

const statusBadges = {
  active: <Badge>Active</Badge>,
  scheduled: <Badge variant="outline">Scheduled</Badge>,
  ended: <Badge variant="secondary">Ended</Badge>,
}

const promotionColumn = createColumnHelper<typeof features, Promotion>()

const Promotions = () => {
  usePageTitle('Promotions')
  const queryClient = useQueryClient()
  const promotions = useQuery(promotionsQuery)
  const groups = useQuery(groupsQuery)
  const items = useQuery(adminItemsQuery)
  const [editing, setEditing] = useState<Promotion | 'new' | null>(null)
  const [removing, setRemoving] = useState<Promotion | null>(null)

  const columns = useMemo(() => {
    const names = new Map(items.data?.items.map((item) => [item.id, item.name]))
    return promotionColumn.columns([
      promotionColumn.accessor('name', {
        header: 'Name',
        cell: ({ row }) => <p className="min-w-28 font-heading text-base font-bold break-words whitespace-normal">{row.original.name}</p>,
      }),
      promotionColumn.accessor('discount_value', {
        header: 'Discount',
        cell: ({ row: { original: p } }) => (
          <span className="tabular-nums">
            {p.discount_type === 'percent' ? `${p.discount_value}%` : formatCents(p.discount_value)}
            <span className="lg:hidden"> off</span>
          </span>
        ),
      }),
      promotionColumn.accessor('item_ids', {
        header: 'Items',
        cell: ({ row }) => (
          <p className="min-w-32 break-words whitespace-normal">
            {row.original.item_ids.map((id) => names.get(id)).filter(Boolean).join(', ')}
          </p>
        ),
      }),
      promotionColumn.accessor('starts_at', {
        header: 'Dates',
        cell: ({ row }) => (
          <>
            <p>{formatDateTime(row.original.starts_at)}</p>
            <p className="text-muted-foreground">to {formatDateTime(row.original.ends_at)}</p>
          </>
        ),
      }),
      promotionColumn.accessor('status', { header: 'Status', cell: ({ row }) => statusBadges[row.original.status] }),
      promotionColumn.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row: { original: p } }) => (
          <RowActions name={p.name} onEdit={() => setEditing(p)} onRemove={() => setRemoving(p)} />
        ),
      }),
    ])
  }, [items.data])

  const sections = useMemo(() => {
    if (!promotions.data || !groups.data) return undefined
    const inGroup = (id: number | null) => promotions.data.promotions.filter((p) => p.group_id === id)
    return [
      ...groups.data.groups.map((group) => ({ ...group, promotions: inGroup(group.id) })),
      { id: 0, name: 'No group', description: '', promotions: inGroup(null) },
    ].filter((section) => section.promotions.length > 0)
  }, [promotions.data, groups.data])

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Promotions</h1>
        <Button disabled={!sections} onClick={() => setEditing('new')}>
          <PlusIcon /> Add promotion
        </Button>
      </div>
      {promotions.isPending || groups.isPending ? (
        <p role="status">Loading…</p>
      ) : !sections ? (
        <QueryError
          message="The promotions couldn't be loaded."
          onRetry={() => Promise.all([promotions.refetch(), groups.refetch()])}
        />
      ) : sections.length === 0 ? (
        <p className="text-muted-foreground">No promotions yet. Add the first one.</p>
      ) : (
        sections.map((section) => (
          <section key={section.id} aria-label={section.name} className="space-y-1 pt-2">
            <h2 className="text-lg break-words">{section.name}</h2>
            {section.description && (
              <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{section.description}</p>
            )}
            <DataTable
              columns={columns}
              data={section.promotions}
              getRowId={(p) => String(p.id)}
              className="max-lg:[&_td:nth-child(-n+3)]:col-span-2 max-lg:[&_td:nth-child(5)]:text-right"
            />
          </section>
        ))
      )}
      {editing && (
        <EditDialog title={editing === 'new' ? 'Add promotion' : 'Edit promotion'} onClose={() => setEditing(null)}>
          <PromotionForm
            promotion={editing === 'new' ? undefined : editing}
            groups={groups.data?.groups ?? []}
            timeZone={promotions.data?.time_zone ?? ''}
            onDone={() => setEditing(null)}
          />
        </EditDialog>
      )}
      {removing && (
        <RemoveDialog
          name={removing.name}
          description="Its discount stops now. Past orders keep it."
          remove={() => removePromotion(removing.id)}
          refresh={() => refreshMenu(queryClient)}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  )
}

const groupColumn = createColumnHelper<typeof features, Group>()

const Groups = () => {
  usePageTitle('Promotion groups')
  const queryClient = useQueryClient()
  const groups = useQuery(groupsQuery)
  const [editing, setEditing] = useState<Group | 'new' | null>(null)
  const [removing, setRemoving] = useState<Group | null>(null)
  const columns = useMemo(
    () =>
      groupColumn.columns([
        groupColumn.accessor('name', {
          header: 'Name',
          cell: ({ row }) => <p className="min-w-28 font-heading text-base font-bold break-words whitespace-normal">{row.original.name}</p>,
        }),
        groupColumn.accessor('description', {
          header: 'Description',
          cell: ({ row }) => <p className="min-w-32 break-words whitespace-pre-line">{row.original.description}</p>,
        }),
        groupColumn.display({
          id: 'actions',
          header: () => <span className="sr-only">Actions</span>,
          cell: ({ row: { original: group } }) => (
            <RowActions name={group.name} onEdit={() => setEditing(group)} onRemove={() => setRemoving(group)} />
          ),
        }),
      ]),
    [],
  )
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Promotion groups</h1>
        <Button onClick={() => setEditing('new')}>
          <PlusIcon /> Add group
        </Button>
      </div>
      {groups.isPending ? (
        <p role="status">Loading…</p>
      ) : !groups.data ? (
        <QueryError message="The groups couldn't be loaded." onRetry={() => groups.refetch()} />
      ) : groups.data.groups.length === 0 ? (
        <p className="text-muted-foreground">No groups yet. Groups keep related promotions together.</p>
      ) : (
        <DataTable
          columns={columns}
          data={groups.data.groups}
          getRowId={(group) => String(group.id)}
          className="max-lg:[&_td]:col-span-2"
        />
      )}
      {editing && (
        <EditDialog title={editing === 'new' ? 'Add group' : 'Edit group'} onClose={() => setEditing(null)}>
          <GroupForm group={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
        </EditDialog>
      )}
      {removing && (
        <RemoveDialog
          name={removing.name}
          description="Its promotions stay active, without a group."
          remove={() => removeGroup(removing.id)}
          refresh={() => refreshMenu(queryClient)}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  )
}
