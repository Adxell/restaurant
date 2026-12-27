import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import { meQuery } from './api'

export const LoginAgain = () => {
  const queryClient = useQueryClient()
  const redirect = useLocation({ select: ({ href }) => href })
  return (
    <>
      Your login has expired.{' '}
      <Link
        to="/login"
        search={{ redirect }}
        className="font-medium underline underline-offset-4"
        // The login page sends people back while they still look logged in.
        onClick={() => queryClient.setQueryData(meQuery.queryKey, null)}
      >
        Log in again
      </Link>
    </>
  )
}
