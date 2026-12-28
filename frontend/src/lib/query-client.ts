import { QueryClient } from '@tanstack/react-query'

/**
 * Without a connection, requests fail and say so. By default they would wait
 * silently until it comes back.
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always', refetchOnReconnect: true },
      mutations: { networkMode: 'always' },
    },
  })
