import { Alert, AlertDescription } from '@/components/ui/alert'
import { isLoggedOut } from '@/features/auth/api'
import { LoginAgain } from '@/features/auth/login-again'

export const FormError = ({ error }: { error: Error | null }) => {
  if (!error || ('fields' in error && Object.keys(error.fields as object).length > 0)) return null
  return (
    <Alert variant="destructive">
      <AlertDescription>{isLoggedOut(error) ? <LoginAgain /> : error.message}</AlertDescription>
    </Alert>
  )
}
