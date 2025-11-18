import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

export interface CloudflareAccount {
  id: string
  account_name: string
  cf_email: string | null
  cf_account_id: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

async function fetchAccounts(): Promise<CloudflareAccount[]> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch('/api/accounts', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch accounts')
  const data = await res.json()
  return data.accounts || []
}

export function useAccounts() {
  return useQuery({
    queryKey: ['accounts'],
    queryFn: fetchAccounts,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
  })
}

export function usePrefetchAccounts() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.prefetchQuery({
      queryKey: ['accounts'],
      queryFn: fetchAccounts,
      staleTime: 5 * 60 * 1000,
    })
  }
}

