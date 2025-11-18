import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/middleware'
import { createServerClient } from '@/lib/supabase/client'
import { CloudflareClient } from '@/lib/cloudflare/client'
import { decryptApiKey, decrypt } from '@/lib/encryption'
import { logActivity } from '@/lib/logging'
import { verifyUserPin, hasUserPin } from '@/lib/auth/auth'

export const runtime = 'edge'

// Helper function to safely decrypt data (for backward compatibility with unencrypted data)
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
    // Log error for debugging
    console.error('Decryption error:', {
      error: error?.message || 'Unknown error',
      valueLength: encryptedValue.length,
      valuePreview: encryptedValue.substring(0, 20) + '...',
    })
    
    // If decryption fails, assume data is not encrypted (backward compatibility)
    return encryptedValue
  }
}

// Helper function to decrypt nameservers array
async function decryptNameservers(nameservers: string[] | null): Promise<string[]> {
  if (!nameservers || nameservers.length === 0) return []
  
  const base64Regex = /^[A-Za-z0-9+/]+=*$/
  
  try {
    return await Promise.all(nameservers.map(async (ns) => {
      // Check if it looks like base64
      if (!ns || !base64Regex.test(ns) || ns.length <= 16) {
        return ns // Return as-is if doesn't look encrypted
      }
      try {
        return await decrypt(ns)
      } catch (error: any) {
        console.error('Nameserver decryption error:', {
          error: error?.message || 'Unknown error',
          ns: ns.substring(0, 20) + '...',
        })
        return ns // Return original if decrypt fails
      }
    }))
  } catch (error: any) {
    console.error('Nameservers decryption error:', error?.message || 'Unknown error')
    return nameservers
  }
}

// GET /api/domains/[id] - Get domain details
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    const supabase = createServerClient()

    const { data, error } = await supabase
      .from('domains')
      .select(`
        *,
        cloudflare_accounts (
          id,
          account_name,
          cf_email
        )
      `)
      .eq('id', params.id)
      .single()

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Domain not found' },
        { status: 404 }
      )
    }

    // Decrypt sensitive data
    const decryptedDomain = {
      ...data,
      domain_name: await safeDecrypt(data.domain_name),
      note: await safeDecrypt(data.note),
      nameservers: await decryptNameservers(data.nameservers),
    }

    // Set cache headers - data is decrypted on server, cached on client via React Query
    const response = NextResponse.json({ domain: decryptedDomain })
    response.headers.set('Cache-Control', 'private, no-cache, no-store, must-revalidate')
    
    return response
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/domains/[id] - Delete domain
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await requireAuth(request)
    if (user instanceof NextResponse) return user

    // Get PIN from request body
    let body: { pin?: string } = {}
    try {
      body = await request.json()
    } catch {
      // Body might be empty or invalid JSON
    }
    
    const { pin } = body

    if (!pin) {
      return NextResponse.json(
        { error: 'PIN is required to delete domain' },
        { status: 400 }
      )
    }

    // Validate PIN format
    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
      return NextResponse.json(
        { error: 'PIN must be 6 digits' },
        { status: 400 }
      )
    }

    // Check if user has PIN set
    const hasPin = await hasUserPin(user.id)
    if (!hasPin) {
      return NextResponse.json(
        { error: 'PIN not set. Please set your PIN first.' },
        { status: 400 }
      )
    }

    // Verify PIN
    try {
      const isValid = await verifyUserPin(user.id, pin)
      if (!isValid) {
        return NextResponse.json(
          { error: 'Invalid PIN' },
          { status: 401 }
        )
      }
    } catch (pinError: any) {
      return NextResponse.json(
        { error: pinError.message || 'PIN verification failed' },
        { status: 401 }
      )
    }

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

    // Get domain name before deletion for logging
    const domainName = await safeDecrypt(domain.domain_name) || 'Unknown Domain'

    // Delete zone from Cloudflare
    try {
      const account = domain.cloudflare_accounts
      const apiKey = await decryptApiKey(account.cf_api_key)
      const email = account.cf_email || null
      const cfClient = new CloudflareClient(email, apiKey)
      await cfClient.deleteZone(domain.cf_zone_id)
    } catch (cfError: any) {
      // Log but continue with database deletion
      console.error('Cloudflare deletion error:', cfError)
    }

    // Delete from database (cascade will delete DNS records)
    const { error: deleteError } = await supabase
      .from('domains')
      .delete()
      .eq('id', params.id)

    if (deleteError) {
      return NextResponse.json(
        { error: deleteError.message },
        { status: 500 }
      )
    }

    // Log activity
    await logActivity({
      user_id: user.id,
      action_type: 'domain_deleted',
      entity_type: 'domain',
      entity_id: params.id,
      entity_name: domainName,
      details: {
        cf_zone_id: domain.cf_zone_id,
        cloudflare_account_id: domain.cloudflare_account_id,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

