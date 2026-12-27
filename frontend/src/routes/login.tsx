import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { meQuery, safeRedirect, setCurrentUser } from '@/features/auth/api'
import { AuthCard } from '@/features/auth/auth-card'
import { LoginForm } from '@/features/auth/login-form'

const Login = () => {
  const search = Route.useSearch()
  const queryClient = useQueryClient()
  const router = useRouter()
  return (
    <AuthCard
      title="Log in"
      redirect={search.redirect}
      footer={
        <>
          New here?
          <Link to="/register" search={search} className="underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm
        onSuccess={async (user) => {
          await setCurrentUser(queryClient, user)
          router.history.push(search.redirect ?? '/menu')
        }}
      />
    </AuthCard>
  )
}

export const Route = createFileRoute('/login')({
  validateSearch: (search): { redirect?: string } => ({ redirect: safeRedirect(search.redirect) }),
  beforeLoad: async ({ context, search }) => {
    if (await context.queryClient.fetchQuery(meQuery)) throw redirect({ href: search.redirect ?? '/menu' })
  },
  component: Login,
})
