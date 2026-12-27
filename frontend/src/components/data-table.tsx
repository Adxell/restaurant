import { type ColumnDef, type RowData, tableFeatures, useTable } from '@tanstack/react-table'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export const features = tableFeatures({})

type Props<T extends RowData> = {
  /** Keep this and data stable between renders. */
  columns: ColumnDef<typeof features, T, any>[]
  data: T[]
  getRowId: (row: T) => string
}

export const DataTable = <T extends RowData>({ columns, data, getRowId }: Props<T>) => {
  const table = useTable({ features, columns, data, getRowId })
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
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
