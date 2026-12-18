import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 min in memory — zero spinner on module switch
      gcTime: 30 * 60 * 1000, // 30 min cache retention
      refetchOnWindowFocus: true, // silent background freshness check
      refetchOnReconnect: true,
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
})
