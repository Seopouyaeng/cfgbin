import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

export interface Domain {
  id: string
  domain_name: string
  cf_zone_id: string
  status: 'active' | 'pending' | 'error'
  nameservers: string[]
  cpanel_ip: string | null
  note: string | null
  created_at: string
  cloudflare_accounts: {
    id: string
    account_name: string
    cf_email: string | null
  }
}

async function fetchDomains(): Promise<Domain[]> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch('/api/domains', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch domains')
  const data = await res.json()
  return data.domains
}

export function useDomains() {
  return useQuery({
    queryKey: ['domains'],
    queryFn: fetchDomains,
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
  })
}

export function usePrefetchDomains() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.prefetchQuery({
      queryKey: ['domains'],
      queryFn: fetchDomains,
      staleTime: 2 * 60 * 1000,
    })
  }
}

