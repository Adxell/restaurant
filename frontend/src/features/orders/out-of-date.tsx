import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { isLoggedOut } from '@/features/auth/api'
import { LoginAgain } from '@/features/auth/login-again'
import { formatDateTime } from '@/lib/dates'

type Props = { query: { isRefetchError: boolean; error: Error | null; dataUpdatedAt: number } }

export const OutOfDate = ({ query }: Props) => {
  if (!query.isRefetchError) return null
  return (
    <Alert variant="destructive">
      <AlertTitle>This page stopped updating</AlertTitle>
      <AlertDescription>
        {isLoggedOut(query.error) ? <LoginAgain /> : 'Check your connection. It will keep trying.'} Last updated{' '}
        {formatDateTime(new Date(query.dataUpdatedAt).toISOString())}.
      </AlertDescription>
    </Alert>
  )
}
