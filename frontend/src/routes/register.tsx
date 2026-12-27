import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { meQuery, safeRedirect, setCurrentUser } from '@/features/auth/api'
import { AuthCard } from '@/features/auth/auth-card'
import { RegisterForm } from '@/features/auth/register-form'

const Register = () => {
  const search = Route.useSearch()
  const queryClient = useQueryClient()
  const router = useRouter()
  return (
    <AuthCard
      title="Create an account"
      redirect={search.redirect}
      footer={
        <>
          Already have an account?
          <Link to="/login" search={search} className="underline underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <RegisterForm
        onSuccess={async (user) => {
          await setCurrentUser(queryClient, user)
          router.history.push(search.redirect ?? '/menu')
        }}
      />
    </AuthCard>
  )
}

export const Route = createFileRoute('/register')({
  validateSearch: (search): { redirect?: string } => ({ redirect: safeRedirect(search.redirect) }),
  beforeLoad: async ({ context, search }) => {
    if (await context.queryClient.fetchQuery(meQuery)) throw redirect({ href: search.redirect ?? '/menu' })
  },
  component: Register,
})
