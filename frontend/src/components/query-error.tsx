import { Button } from '@/components/ui/button'

export const QueryError = ({ message, onRetry }: { message: string; onRetry: () => void }) => {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-4">
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}
