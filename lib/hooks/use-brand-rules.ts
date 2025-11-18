import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

export interface BrandRule {
  id: string
  brand_name: string
  cloudflare_account_id: string
  cpanel_template_id: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  cloudflare_accounts: {
    id: string
    account_name: string
    cf_email: string | null
  }
  cpanel_templates: {
    id: string
    template_name: string
    server_ip: string
  } | null
}

async function fetchBrandRules(): Promise<BrandRule[]> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch('/api/brand-rules', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch brand rules')
  const data = await res.json()
  return data.brandRules || []
}

export function useBrandRules() {
  return useQuery({
    queryKey: ['brand-rules'],
    queryFn: fetchBrandRules,
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
  })
}

