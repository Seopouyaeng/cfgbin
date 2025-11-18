import { useQuery } from '@tanstack/react-query'

export interface CPanelTemplate {
  id: string
  template_name: string
  server_ip: string
  is_default: boolean
  created_at: string
  updated_at: string
}

async function fetchTemplates(): Promise<CPanelTemplate[]> {
  const token = localStorage.getItem('auth_token')
  const res = await fetch('/api/templates', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  })
  if (!res.ok) throw new Error('Failed to fetch templates')
  const data = await res.json()
  return data.templates || []
}

export function useTemplates() {
  return useQuery({
    queryKey: ['cpanel-templates'],
    queryFn: fetchTemplates,
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  })
}

