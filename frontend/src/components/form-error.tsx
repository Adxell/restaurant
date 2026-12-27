import { Alert, AlertDescription } from '@/components/ui/alert'

export const FormError = ({ error }: { error: Error | null }) => {
  if (!error || ('fields' in error && Object.keys(error.fields as object).length > 0)) return null
  return (
    <Alert variant="destructive">
      <AlertDescription>{error.message}</AlertDescription>
    </Alert>
  )
}
