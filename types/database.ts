export interface CloudflareAccount {
  id: string
  account_name: string
  cf_email: string
  cf_api_key: string // encrypted
  cf_account_id: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Domain {
  id: string
  cloudflare_account_id: string
  domain_name: string
  cf_zone_id: string
  status: 'active' | 'pending' | 'error'
  nameservers: string[]
  cpanel_ip: string | null
  created_at: string
  updated_at: string
}

export interface DNSRecord {
  id: string
  domain_id: string
  cf_record_id: string
  record_type: string
  name: string
  content: string
  ttl: number
  priority: number | null
  proxied: boolean
  created_at: string
  updated_at: string
}

export interface Redirect {
  id: string
  domain_id: string
  cf_rule_id: string | null
  source_url: string
  target_url: string
  redirect_type: 301 | 302 | 307 | 308
  status: 'active' | 'inactive'
  created_at: string
  updated_at: string
}

export interface Subdomain {
  id: string
  domain_id: string
  subdomain_name: string
  record_type: 'A' | 'CNAME' | 'AAAA'
  content: string
  cf_record_id: string | null
  created_at: string
  updated_at: string
}

