import { type QueryClient, queryOptions, useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'

export type User = {
  id: number
  email: string
  first_name: string
  last_name: string
  role: 'customer' | 'admin'
}

export type RegisterInput = {
  first_name: string
  last_name: string
  email: string
  password: string
  date_of_birth: string
}

export type LoginInput = { email: string; password: string }

export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: async (): Promise<User | null> => {
    try {
      return await api<User>('/api/v1/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  staleTime: 30_000,
})

export const isLoggedOut = (error: Error | null) => error instanceof ApiError && error.code === 'unauthenticated'

export const useMe = () => useQuery(meQuery)

export const register = (body: RegisterInput) => api<User>('/api/v1/auth/register', { method: 'POST', body })
export const login = (body: LoginInput) => api<User>('/api/v1/auth/login', { method: 'POST', body })
export const logout = () => api<void>('/api/v1/auth/logout', { method: 'POST' })

/** Call after login or logout, so no data from the previous user stays cached. */
export const setCurrentUser = async (queryClient: QueryClient, user: User | null) => {
  await queryClient.cancelQueries()
  queryClient.removeQueries({ type: 'inactive', predicate: (q) => q.queryKey[0] !== 'me' })
  queryClient.setQueryData(meQuery.queryKey, user)
}

export const safeRedirect = (target: unknown): string | undefined => {
  if (typeof target !== 'string' || !target.startsWith('/')) return undefined
  try {
    const url = new URL(target, window.location.origin)
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : undefined
  } catch {
    return undefined
  }
}
