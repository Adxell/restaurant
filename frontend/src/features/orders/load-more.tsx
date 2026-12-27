import { Button } from '@/components/ui/button'

type Props = {
  label: string
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; fetchNextPage: () => unknown }
}

export const LoadMore = ({ query, label }: Props) => {
  if (!query.hasNextPage) return null
  return (
    <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
      {query.isFetchingNextPage ? 'Loading…' : query.isFetchNextPageError ? 'Try loading again' : label}
    </Button>
  )
}
