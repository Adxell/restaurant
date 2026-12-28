import { type ColumnDef, type RowData, tableFeatures, useTable } from '@tanstack/react-table'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

/** On phones and tablets each row is a block, so its buttons are always in view. */
const blocksOnSmallScreens = cn(
  'max-lg:[&_:is(table,tbody)]:block max-lg:[&_thead]:sr-only',
  'max-lg:[&_tbody_tr]:grid max-lg:[&_tbody_tr]:grid-cols-2 max-lg:[&_tbody_tr]:gap-y-1 max-lg:[&_tbody_tr]:p-2',
  'max-lg:[&_td:last-child]:col-span-2 max-lg:[&_td:empty]:hidden',
)

export const features = tableFeatures({})

type Props<T extends RowData> = {
  /** Keep this and data stable between renders. */
  columns: ColumnDef<typeof features, T, any>[]
  data: T[]
  getRowId: (row: T) => string
  className?: string
}

export const DataTable = <T extends RowData>({ columns, data, getRowId, className }: Props<T>) => {
  const table = useTable({ features, columns, data, getRowId })
  return (
    <div className={cn('overflow-hidden rounded-xl border bg-card', blocksOnSmallScreens, className)}>
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead key={header.id}>
                  <table.FlexRender header={header} />
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
