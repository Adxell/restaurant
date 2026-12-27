import type { OrderLine } from './api'

export const LineDetails = ({ line }: { line: OrderLine }) => {
  return (
    <>
      {line.components.length > 0 && (
        <p className="text-sm break-words text-muted-foreground">
          {line.components.map((c) => `${c.quantity} × ${c.name}`).join(', ')}
        </p>
      )}
      {line.promotion_name && <p className="text-sm break-words text-muted-foreground">{line.promotion_name}</p>}
    </>
  )
}
