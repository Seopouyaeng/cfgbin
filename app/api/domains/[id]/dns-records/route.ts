import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { CloudflareClient } from '@/lib/cloudflare/client'
import { decryptApiKey, decrypt } from '@/lib/encryption'

export const runtime = 'edge'

// Helper function to safely decrypt data
async function safeDecrypt(encryptedValue: string | null): Promise<string | null> {
  if (!encryptedValue) return null
  
  // Check if value looks like base64 (encrypted data)
  const base64Regex = /^[A-Za-z0-9+/]+=*$/
  const looksLikeBase64 = base64Regex.test(encryptedValue) && encryptedValue.length > 16
  
  // If it doesn't look like base64, assume it's plain text (backward compatibility)
  if (!looksLikeBase64) {
    return encryptedValue
  }
  
  try {
    return await decrypt(encryptedValue)
  } catch (error: any) {
    console.error('Decryption error:', {
      error: error?.message || 'Unknown error',
      valueLength: encryptedValue.length,
      valuePreview: encryptedValue.substring(0, 20) + '...',
    })
    return encryptedValue
  }
}

// GET /api/domains/[id]/dns-records - Get DNS records for a domain
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()

    // Get domain with account info
    const { data: domain, error: domainError } = await supabase
      .from('domains')
      .select(`
        *,
        cloudflare_accounts (*)
      `)
      .eq('id', params.id)
      .single()

    if (domainError || !domain) {
      return NextResponse.json(
        { error: 'Domain not found' },
        { status: 404 }
      )
    }

    // Get Cloudflare client
    const account = domain.cloudflare_accounts
    const apiKey = await decryptApiKey(account.cf_api_key)
    const email = account.cf_email ? await safeDecrypt(account.cf_email) : null
    const cfClient = new CloudflareClient(email, apiKey)

    // Get DNS records from Cloudflare
    const dnsRecords = await cfClient.listDNSRecords(domain.cf_zone_id)

    return NextResponse.json({ dnsRecords })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch DNS records' },
      { status: 500 }
    )
  }
}

