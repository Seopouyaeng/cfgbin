import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { CloudflareClient } from '@/lib/cloudflare/client'
import { decryptApiKey, encrypt, decrypt } from '@/lib/encryption'

export const runtime = 'edge'

// Helper function to decrypt nameservers array
async function decryptNameservers(nameservers: string[] | null): Promise<string[]> {
  if (!nameservers || nameservers.length === 0) return []
  try {
    return await Promise.all(nameservers.map(ns => decrypt(ns)))
  } catch (error) {
    // If decryption fails, assume data is not encrypted (backward compatibility)
    return nameservers
  }
}

// GET /api/domains/[id]/status - Check domain status from Cloudflare
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()

    // Get domain with account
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

    // Get zone status from Cloudflare
    const account = domain.cloudflare_accounts
    const apiKey = await decryptApiKey(account.cf_api_key)
    const email = account.cf_email || null
    const cfClient = new CloudflareClient(email, apiKey)

    const zone = await cfClient.getZone(domain.cf_zone_id)

    // Encrypt nameservers before saving
    const nameserversArray = zone.name_servers || []
    const encryptedNameservers = nameserversArray.length > 0
      ? await Promise.all(nameserversArray.map(ns => encrypt(ns)))
      : []

    // Update domain status in database
    await supabase
      .from('domains')
      .update({
        status: zone.status === 'active' ? 'active' : 'pending',
        nameservers: encryptedNameservers,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.id)

    // Return decrypted nameservers in response
    const decryptedNameservers = await decryptNameservers(encryptedNameservers)

    return NextResponse.json({
      status: zone.status === 'active' ? 'active' : 'pending',
      nameservers: decryptedNameservers,
      zone: zone,
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

