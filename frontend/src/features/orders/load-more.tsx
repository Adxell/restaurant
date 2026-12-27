import { Button } from '@/components/ui/button'

type Props = {
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; isFetchNextPageError: boolean; fetchNextPage: () => unknown }
}

export const LoadMore = ({ query }: Props) => {
  if (!query.hasNextPage) return null
  return (
    <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
      {query.isFetchingNextPage ? 'Loading…' : query.isFetchNextPageError ? 'Try loading again' : 'Load older orders'}
    </Button>
  )
}
